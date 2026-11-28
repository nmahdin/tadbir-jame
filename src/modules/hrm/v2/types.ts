/* ============================================================================
 * TADBIR Comprehensive — HRM 2.0 Normalized Domain Types (schemaVersion 8)
 * Extends existing HRMRepositorySlice without breaking or duplicating any v1 entity.
 * Strictly fictional HR prototype metadata — zero payroll/tax/identity/medical PII.
 * ============================================================================ */

import type {
  EmploymentType,
  ProficiencyLevel,
  ReviewCriterion,
  ReviewScoreItem,
} from '../types';

/* ==================== 1. Employee Engagements, Units & Position Assignments ==================== */

export interface EmployeeEngagement {
  id: string;
  workspaceId: string;
  employeeId: string;
  employerOrganizationId: string | null;
  engagementNumber: number; // 1 = initial hire, 2 = rehire, etc.
  employmentType: EmploymentType;
  startDate: string;
  endDate: string | null;
  status: 'preboarding' | 'active' | 'ended';
  endReason?: string | null;
  notes?: string;
  createdAt: string;
}

export interface OrganizationalUnit {
  id: string;
  workspaceId: string;
  code: string;
  name: string;
  unitType: 'division' | 'tribe' | 'squad' | 'committee' | 'branch';
  parentUnitId: string | null;
  departmentId: string | null;
  leadEmployeeId: string | null;
  status: 'active' | 'archived';
  createdAt: string;
}

export interface JobLevel {
  id: string;
  workspaceId: string;
  code: string;
  title: string;
  rankOrder: number;
  track: 'ic' | 'management' | 'executive' | 'internship';
  description: string;
  active: boolean;
}

export interface EmploymentTypeDef {
  id: string;
  workspaceId: string;
  code: EmploymentType;
  labelFa: string;
  defaultWeeklyHours: number;
  eligibleForAnnualLeave: boolean;
  active: boolean;
}

export type PositionAssignmentType = 'primary' | 'temporary' | 'acting' | 'promotion' | 'transfer';

export interface EmployeePositionAssignment {
  id: string;
  workspaceId: string;
  employeeId: string;
  departmentId: string | null;
  positionId: string | null;
  organizationalUnitId?: string | null;
  assignmentType: PositionAssignmentType;
  effectiveFrom: string; // YYYY-MM-DD
  effectiveTo: string | null; // null = currently active
  reason: string;
  changedByName: string;
  createdAt: string;
}

export interface CustomEmployeeFieldDef {
  id: string;
  workspaceId: string;
  fieldKey: string;
  label: string;
  fieldType: 'text' | 'number' | 'date' | 'select';
  options?: string[];
  confidential: boolean;
  active: boolean;
}

export interface CustomEmployeeFieldValue {
  id: string;
  workspaceId: string;
  employeeId: string;
  fieldDefId: string;
  value: string;
  updatedAt: string;
}

/* ==================== 2. Recruitment & ATS 2.0 ==================== */

export interface RecruitmentStageDef {
  id: string;
  key: string;
  labelFa: string;
  order: number;
  isTerminal: boolean;
  outcomeKind?: 'hired' | 'rejected' | 'withdrawn' | 'active';
}

export interface RecruitmentPipeline {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  isDefault: boolean;
  stages: RecruitmentStageDef[];
  createdAt: string;
}

export interface RecruitmentSource {
  id: string;
  workspaceId: string;
  code: string;
  name: string;
  category: 'referral' | 'job_board' | 'career_form' | 'campaign' | 'direct' | 'agency';
  active: boolean;
}

export type InterviewStatus = 'scheduled' | 'completed' | 'cancelled' | 'no_show';

export interface InterviewRecord {
  id: string;
  workspaceId: string;
  applicationId: string;
  candidateId: string;
  title: string;
  interviewType: 'screening' | 'technical' | 'culture' | 'panel' | 'final';
  scheduledDate: string;
  scheduledTime: string;
  durationMinutes: number;
  interviewerNames: string[];
  calendarMeetingRef?: string | null;
  status: InterviewStatus;
  notes?: string;
  createdAt: string;
}

export interface InterviewFeedbackRecord {
  id: string;
  workspaceId: string;
  interviewId: string;
  applicationId: string;
  reviewerName: string;
  rating: number; // 1..5
  recommendation: 'strong_hire' | 'hire' | 'hold' | 'no_hire';
  strengths: string;
  concerns: string;
  submittedAt: string;
}

export interface CandidateAssessment {
  id: string;
  workspaceId: string;
  applicationId: string;
  candidateId: string;
  title: string;
  category: 'technical_task' | 'case_study' | 'language' | 'structured_rubric';
  maxScore: number;
  score: number;
  weightPercent: number;
  evaluatorName: string;
  summary: string;
  completedAt: string;
}

export type EmploymentOfferStatus =
  | 'draft'
  | 'pending_approval'
  | 'issued'
  | 'accepted'
  | 'rejected'
  | 'expired'
  | 'withdrawn';

export interface EmploymentOffer {
  id: string;
  workspaceId: string;
  offerCode: string;
  applicationId: string;
  candidateId: string;
  jobOpeningId: string;
  positionId: string | null;
  departmentId: string | null;
  employmentType: EmploymentType;
  proposedStartDate: string;
  expiresAt: string;
  status: EmploymentOfferStatus;
  fictionalCompensationBandLabel: string; // Fictional demo band only, never real payroll
  nonBindingDisclaimer: string;
  workflowInstanceId?: string | null;
  issuedAt?: string | null;
  acceptanceRecordedAt?: string | null;
  decisionNote?: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface HiringDecision {
  id: string;
  workspaceId: string;
  applicationId: string;
  candidateId: string;
  offerId?: string | null;
  decision: 'approve_hire' | 'reject' | 'hold';
  decidedByName: string;
  decidedAt: string;
  rationale: string;
  convertedEmployeeId?: string | null;
}

/* ==================== 3. Onboarding Dependencies, Access Requests & Offboarding Exit Records ==================== */

export interface OnboardingStepDependency {
  id: string;
  workspaceId: string;
  processId: string;
  stepId: string;
  dependsOnStepId: string;
}

export interface AccessProvisionRequest {
  id: string;
  workspaceId: string;
  employeeId: string;
  processId: string | null;
  requestKind: 'provision' | 'revoke';
  targetSystemLabel: string; // e.g. 'دسترسی فضای کاری تدبیر (بدون حذف حساب کاربری)'
  status: 'requested' | 'approved' | 'completed' | 'cancelled';
  requestedByName: string;
  requestedAt: string;
  completedAt?: string | null;
  note?: string;
}

export interface ExitRecord {
  id: string;
  workspaceId: string;
  employeeId: string;
  offboardingProcessId: string | null;
  finalWorkingDate: string;
  exitCategory: 'voluntary_resignation' | 'mutual_agreement' | 'contract_end' | 'termination_for_cause';
  exitReason: string;
  openResponsibilitiesCleared: boolean;
  equipmentReturned: boolean;
  contractClosedRefId: string | null;
  accessRevocationRefId: string | null;
  exitInterviewNotes?: string;
  completedByName: string;
  completedAt: string;
}

/* ==================== 4. Immutable Contract Revisions ==================== */

export interface ContractRevision {
  id: string;
  workspaceId: string;
  contractId: string;
  employeeId: string;
  revisionNumber: number;
  action: 'activated_snapshot' | 'renewed_snapshot' | 'amended_snapshot' | 'terminated_snapshot';
  frozenAt: string;
  frozenByName: string;
  termsSnapshot: {
    contractNumber: string;
    title: string;
    employmentType: EmploymentType;
    startDate: string;
    endDate: string | null;
    weeklyHours: number;
    fictionalCompensationSummary: string;
    nonBindingNotice: string;
  };
}

/* ==================== 5. Work Calendars, Shifts, Exceptions, Attendance Corrections & Period Timesheets ==================== */

export interface WorkCalendar {
  id: string;
  workspaceId: string;
  name: string;
  timezone: string;
  weekendDays: number[]; // 0=Sun..6=Sat (Iran default: [4, 5] or [5])
  workingDaysPerWeek: number;
  standardDailyMinutes: number;
  isDefault: boolean;
  createdAt: string;
}

export interface ShiftDefinition {
  id: string;
  workspaceId: string;
  calendarId: string;
  code: string;
  name: string;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  breakMinutes: number;
  isOvernight: boolean;
  graceLateMinutes: number;
  overtimeThresholdMinutes: number;
  active: boolean;
}

export interface ScheduleException {
  id: string;
  workspaceId: string;
  employeeId: string;
  date: string;
  exceptionType: 'day_off_swap' | 'remote_override' | 'special_shift' | 'half_day';
  overrideStartTime?: string | null;
  overrideEndTime?: string | null;
  reason: string;
  status: 'approved' | 'pending' | 'rejected';
  createdAt: string;
}

export interface ShiftSwapRequest {
  id: string;
  workspaceId: string;
  requesterEmployeeId: string;
  targetEmployeeId: string;
  swapDate: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  decidedByName?: string | null;
  createdAt: string;
}

export interface AttendanceCorrectionRequest {
  id: string;
  workspaceId: string;
  attendanceRecordId: string;
  employeeId: string;
  workDate: string;
  previousCheckIn: string | null;
  previousCheckOut: string | null;
  requestedCheckIn: string | null;
  requestedCheckOut: string | null;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  workflowInstanceId?: string | null;
  requestedByName: string;
  requestedAt: string;
  decidedByName?: string | null;
  decidedAt?: string | null;
  decisionNote?: string;
}

export interface TimesheetPeriod {
  id: string;
  workspaceId: string;
  employeeId: string;
  periodKind: 'weekly' | 'monthly';
  periodStart: string;
  periodEnd: string;
  status: 'draft' | 'submitted' | 'approved' | 'rejected';
  totalHours: number;
  projectSummaryNote?: string;
  submittedAt?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  financeBoundaryNote: string; // Explicitly clarifies zero automatic payroll/expense creation
  createdAt: string;
}

/* ==================== 6. Auditable Leave Policies, Accrual Rules & Balance Ledger ==================== */

export interface LeavePolicy {
  id: string;
  workspaceId: string;
  leaveTypeId: string;
  name: string;
  annualEntitlementDays: number;
  carryOverCapDays: number;
  allowNegativeBalance: boolean;
  excludeHolidaysFromCount: boolean;
  requiresWorkflowApproval: boolean;
  linkedWorkflowDefinitionId?: string | null;
  active: boolean;
}

export interface LeaveAccrualRule {
  id: string;
  workspaceId: string;
  leaveTypeId: string;
  name: string;
  frequency: 'monthly' | 'quarterly' | 'annual';
  daysPerCycle: number;
  eligibleEmploymentTypes: EmploymentType[];
  lastExecutedPeriod?: string | null; // e.g. '2026-11'
  active: boolean;
}

export type LeaveBalanceEntryType =
  | 'opening_allocation'
  | 'accrual'
  | 'approved_consumption'
  | 'manual_adjustment'
  | 'cancellation_reversal';

export interface LeaveBalanceEntry {
  id: string;
  workspaceId: string;
  employeeId: string;
  leaveTypeId: string;
  year: number;
  entryType: LeaveBalanceEntryType;
  deltaDays: number; // positive for opening/accrual/reversal, negative for approved_consumption
  referenceLeaveRequestId?: string | null;
  referenceAccrualPeriod?: string | null;
  note: string;
  actorName: string;
  createdAt: string;
}

/* ==================== 7. Performance Templates, Immutable Snapshots & Development Plans ==================== */

export interface ReviewTemplate {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  criteria: ReviewCriterion[];
  updatedAt: string;
  createdAt: string;
}

export interface PerformanceReviewSnapshot {
  id: string;
  workspaceId: string;
  reviewId: string;
  cycleId: string;
  employeeId: string;
  templateId: string | null;
  templateName: string;
  frozenCriteria: ReviewCriterion[];
  frozenScores: ReviewScoreItem[];
  frozenFinalScorePercent: number;
  finalizedByName: string;
  finalizedAt: string;
}

export interface PeerFeedbackRecord {
  id: string;
  workspaceId: string;
  reviewId: string;
  employeeId: string;
  peerEmployeeId: string;
  peerName: string;
  relationshipLabel: string;
  rating: number;
  comment: string;
  submittedAt: string;
}

export interface DevelopmentActionPlan {
  id: string;
  workspaceId: string;
  employeeId: string;
  title: string;
  targetSkillId?: string | null;
  linkedReviewId?: string | null;
  targetDate: string;
  status: 'planned' | 'in_progress' | 'completed';
  actionSteps: string;
  createdAt: string;
}

/* ==================== 8. Position Skill Requirements & Normalized Training ==================== */

export interface PositionRequiredSkill {
  id: string;
  workspaceId: string;
  positionId: string;
  skillId: string;
  requiredProficiency: ProficiencyLevel;
  mandatory: boolean;
}

export interface TrainingProgram {
  id: string;
  workspaceId: string;
  code: string;
  title: string;
  category: 'technical' | 'compliance' | 'leadership' | 'onboarding' | 'safety';
  providerLabel: string;
  durationHours: number;
  relatedSkillIds: string[];
  grantsCertification: boolean;
  certificationValidityMonths?: number | null;
  active: boolean;
  createdAt: string;
}

export interface TrainingAssignment {
  id: string;
  workspaceId: string;
  programId: string;
  employeeId: string;
  assignedByName: string;
  assignedAt: string;
  dueDate: string;
  mandatory: boolean;
  status: 'assigned' | 'in_progress' | 'completed' | 'overdue' | 'cancelled';
  completedAt?: string | null;
  certificateExpiresAt?: string | null;
  note?: string;
}

/* ==================== 9. HR Settings, Permissions, Audit & Migration Metadata ==================== */

export interface HRSettingsConfig {
  workspaceId: string;
  employeeCodePrefix: string;
  employeeCodePadding: number;
  allowOverlappingPrimaryAssignments: boolean;
  allowOverlappingActiveContracts: boolean;
  allowOverlappingTimesheetEntries: boolean;
  contractExpiryAlertDays: number[]; // [30, 60, 90]
  documentCategories: string[];
  activeActorRole: 'hr_admin' | 'hr_specialist' | 'manager' | 'employee_self';
  updatedAt: string;
}

export interface HRPermissionRoleConfig {
  id: string;
  workspaceId: string;
  roleKey: 'hr_admin' | 'hr_specialist' | 'manager' | 'employee_self';
  labelFa: string;
  canViewGeneralDirectory: boolean;
  canViewConfidentialHrData: boolean;
  canManageContracts: boolean;
  canApproveLeave: boolean;
  canFinalizeReviews: boolean;
  canConfigureHrAdmin: boolean;
}

export interface HRAuditEventV2 {
  id: string;
  workspaceId: string;
  entityType: string;
  entityId: string;
  action: string;
  actorName: string;
  actorRole: string;
  beforeSummary?: string;
  afterSummary?: string;
  reason?: string;
  createdAt: string;
}

export interface HrmMigrationReport {
  migratedAt: string;
  fromSchemaVersion: number;
  toSchemaVersion: number;
  preservedEmployees: number;
  preservedDepartments: number;
  preservedLeaveRequests: number;
  backfilledEngagements: number;
  backfilledPositionAssignments: number;
  backfilledContractRevisions: number;
  backfilledLeaveLedgerEntries: number;
  backfilledReviewSnapshots: number;
  notes: string[];
}

/* ==================== Complete HRM 2.0 Repository Slice ==================== */

export interface HrmV2Slice {
  hrmEngagements: EmployeeEngagement[];
  hrmOrganizationalUnits: OrganizationalUnit[];
  hrmJobLevels: JobLevel[];
  hrmEmploymentTypeDefs: EmploymentTypeDef[];
  hrmPositionAssignments: EmployeePositionAssignment[];
  hrmCustomFieldDefs: CustomEmployeeFieldDef[];
  hrmCustomFieldValues: CustomEmployeeFieldValue[];

  hrmRecruitmentPipelines: RecruitmentPipeline[];
  hrmRecruitmentSources: RecruitmentSource[];
  hrmInterviews: InterviewRecord[];
  hrmInterviewFeedbacks: InterviewFeedbackRecord[];
  hrmCandidateAssessments: CandidateAssessment[];
  hrmEmploymentOffers: EmploymentOffer[];
  hrmHiringDecisions: HiringDecision[];

  hrmOnboardingDependencies: OnboardingStepDependency[];
  hrmAccessRequests: AccessProvisionRequest[];
  hrmExitRecords: ExitRecord[];

  hrmContractRevisions: ContractRevision[];

  hrmWorkCalendars: WorkCalendar[];
  hrmShiftDefinitions: ShiftDefinition[];
  hrmScheduleExceptions: ScheduleException[];
  hrmShiftSwapRequests: ShiftSwapRequest[];
  hrmAttendanceCorrections: AttendanceCorrectionRequest[];
  hrmTimesheetPeriods: TimesheetPeriod[];

  hrmLeavePolicies: LeavePolicy[];
  hrmLeaveAccrualRules: LeaveAccrualRule[];
  hrmLeaveBalanceEntries: LeaveBalanceEntry[];

  hrmReviewTemplates: ReviewTemplate[];
  hrmReviewSnapshots: PerformanceReviewSnapshot[];
  hrmPeerFeedbacks: PeerFeedbackRecord[];
  hrmDevelopmentPlans: DevelopmentActionPlan[];

  hrmPositionRequiredSkills: PositionRequiredSkill[];
  hrmTrainingPrograms: TrainingProgram[];
  hrmTrainingAssignments: TrainingAssignment[];

  hrmSettingsConfigs: HRSettingsConfig[];
  hrmPermissionRoles: HRPermissionRoleConfig[];
  hrmAuditEventsV2: HRAuditEventV2[];
  hrmMigrationReport: HrmMigrationReport | null;
}

/* ==================== Persian UI Labels ==================== */

export const OFFER_STATUS_LABELS: Record<EmploymentOfferStatus, string> = {
  draft: 'پیش‌نویس پیشنهاد',
  pending_approval: 'در انتظار تأیید',
  issued: 'صادرشده برای نامزد',
  accepted: 'پذیرفته‌شده توسط نامزد',
  rejected: 'ردشده توسط نامزد',
  expired: 'منقضی‌شده',
  withdrawn: 'پس‌گرفته‌شده',
};

export const LEAVE_LEDGER_ENTRY_LABELS: Record<LeaveBalanceEntryType, string> = {
  opening_allocation: 'سهمیه افتتاحیه',
  accrual: 'استحقاق دوره‌ای',
  approved_consumption: 'کسر مرخصی تأییدشده',
  manual_adjustment: 'تعدیل دستی منابع انسانی',
  cancellation_reversal: 'برگشت مانده (لغو مرخصی)',
};

export const POSITION_ASSIGNMENT_TYPE_LABELS: Record<PositionAssignmentType, string> = {
  primary: 'انتصاب اصلی',
  temporary: 'انتصاب موقت',
  acting: 'سرپرست موقت (Acting)',
  promotion: 'ارتقای شغلی',
  transfer: 'انتقال سازمانی',
};

export const EXIT_CATEGORY_LABELS: Record<ExitRecord['exitCategory'], string> = {
  voluntary_resignation: 'استعفای داوطلبانه',
  mutual_agreement: 'توافق دوجانبه',
  contract_end: 'پایان مدت قرارداد',
  termination_for_cause: 'خاتمه همکاری سازمانی',
};

export const HR_ACTOR_ROLE_LABELS: Record<HRSettingsConfig['activeActorRole'], string> = {
  hr_admin: 'مدیر ارشد منابع انسانی (دسترسی کامل)',
  hr_specialist: 'کارشناس منابع انسانی',
  manager: 'مدیر واحد / تیم',
  employee_self: 'کارمند عادی (فقط سلف‌سرویس و دایرکتوری عمومی)',
};
