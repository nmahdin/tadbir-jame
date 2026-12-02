import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Award,
  Briefcase,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  FileEdit,
  FileText,
  History,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Target,
  UserCheck,
} from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { Checkbox } from '../../../components/ui/Checkbox';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanStatusBadge,
  OceanWidget,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { useHrm } from '../useHrm';
import { useHrmV2 } from '../v2/useHrmV2';
import { POSITION_ASSIGNMENT_TYPE_LABELS } from '../v2/types';
import {
  ATTENDANCE_STATUS_LABELS,
  CONTRACT_STATUS_LABELS,
  DOCUMENT_VISIBILITY_LABELS,
  EMPLOYEE_STATUS_LABELS,
  EMPLOYMENT_TYPE_LABELS,
  HISTORY_EVENT_LABELS,
  LEAVE_STATUS_LABELS,
  PROFICIENCY_LABELS,
  REVIEW_STATUS_LABELS,
  WORK_MODE_LABELS,
  type EmployeeStatus,
} from '../types';
import { HrmJalaliDatePicker } from '../components/HrmJalaliDatePicker';
import { buildEmployee360Metrics, formatHrmDateJalali } from '../hrmDateBridge';

type ProfileTab = 'overview' | 'contracts_docs' | 'attendance_leave' | 'performance_training';

/**
 * Dedicated full-page 360° Employee Profile View.
 * Shows KPI summary strip, white-boxed capsule tabs, employment history, contracts & documents,
 * attendance & leave balances, performance reviews, goals, skills, and trainings.
 */
export const EmployeeDetailPage: React.FC = () => {
  const { employeeId } = useParams<{ employeeId: string }>();
  const navigate = useNavigate();

  const {
    activeWorkspace,
    employees,
    departments,
    positions,
    employmentHistory,
    contracts,
    workSchedules,
    scheduleAssignments,
    attendanceRecords,
    timesheetEntries,
    leaveTypes,
    leaveRequests,
    performanceReviews,
    reviewCycles,
    employeeGoals,
    skills,
    employeeSkills,
    trainings,
    documents,
    onboardingProcesses,
    getEffectiveLeaveBalance,
    updateEmployee,
    toggleProcessStep,
    addEmployeeGoal,
    addEmployeeDocument,
  } = useHrm();

  const v2 = useHrmV2();
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalRef, setNewGoalRef] = useState('');
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocFile, setNewDocFile] = useState('');
  const [customDrafts, setCustomDrafts] = useState<Record<string, string>>({});

  const employee = useMemo(
    () => employees.find((e) => e.id === employeeId) ?? null,
    [employees, employeeId]
  );

  const empContracts = useMemo(
    () => (employee ? contracts.filter((c) => c.employeeId === employee.id) : []),
    [contracts, employee]
  );
  const empAttendance = useMemo(
    () => (employee ? attendanceRecords.filter((a) => a.employeeId === employee.id) : []),
    [attendanceRecords, employee]
  );
  const empReviews = useMemo(
    () => (employee ? performanceReviews.filter((r) => r.employeeId === employee.id) : []),
    [performanceReviews, employee]
  );

  const kpiMetrics = useMemo(() => {
    if (!employee) return null;
    const availableLeaveDaysByType = leaveTypes.map(
      (lt) => v2.getLeaveLedgerSummary(employee.id, lt.id, 2026).availableDays
    );
    const authoritativeScoresByReviewId: Record<string, number | null> = {};
    for (const r of empReviews) {
      authoritativeScoresByReviewId[r.id] = v2.getAuthoritativeScore(r.id).scorePercent;
    }
    return buildEmployee360Metrics({
      contracts: empContracts,
      availableLeaveDaysByType,
      attendanceRecords: empAttendance,
      reviews: empReviews,
      authoritativeScoresByReviewId,
    });
  }, [employee, leaveTypes, empContracts, empAttendance, empReviews, v2]);

  if (!employee || !kpiMetrics) {
    return (
      <PageSurface className="space-y-4">
        <PageHeader
          title="پرونده کارمند یافت نشد"
          backTo="/hrm/employees"
          backLabel="بازگشت به فهرست کارکنان"
        />
        <OceanPanel className="py-10 text-center space-y-3">
          <p className="text-[14px] font-semibold text-[var(--tadbir-text-primary)]">
            پرونده درخواستی در فضای کاری «{activeWorkspace.name}» وجود ندارد.
          </p>
          <OceanButton onClick={() => navigate('/hrm/employees')}>
            بازگشت به کارکنان و پرونده‌ها
          </OceanButton>
        </OceanPanel>
      </PageSurface>
    );
  }

  const department = departments.find((d) => d.id === employee.departmentId);
  const position = positions.find((p) => p.id === employee.positionId);
  const manager = employees.find((e) => e.id === employee.managerEmployeeId);
  const directReports = employees.filter(
    (e) => e.managerEmployeeId === employee.id && e.status !== 'archived'
  );

  const empHistory = employmentHistory.filter((h) => h.employeeId === employee.id);
  const empSchedules = scheduleAssignments.filter((a) => a.employeeId === employee.id);
  const empTimesheets = timesheetEntries.filter((t) => t.employeeId === employee.id);
  const empLeaves = leaveRequests.filter((l) => l.employeeId === employee.id);
  const empGoals = employeeGoals.filter((g) => g.employeeId === employee.id);
  const empSkills = employeeSkills.filter((s) => s.employeeId === employee.id);
  const empTrainings = trainings.filter((t) => t.employeeId === employee.id);
  const empDocs = documents.filter((d) => d.employeeId === employee.id);
  const empProcesses = onboardingProcesses.filter((p) => p.employeeId === employee.id);
  const empEngagements = v2.engagements.filter((eg) => eg.employeeId === employee.id);
  const empPositionAssignments = v2.positionAssignments.filter(
    (pa) => pa.employeeId === employee.id
  );
  const empContractRevisions = v2.contractRevisions.filter((cr) => cr.employeeId === employee.id);
  const visibleCustomFields = v2.customFieldDefs.filter(
    (cf) => cf.active && (!cf.confidential || v2.activePermission.canViewConfidentialHrData)
  );

  const statusTone =
    employee.status === 'active'
      ? 'success'
      : employee.status === 'preboarding' || employee.status === 'on_leave'
        ? 'info'
        : employee.status === 'suspended'
          ? 'warning'
          : 'neutral';

  const handleQuickStatus = (nextStatus: EmployeeStatus) => {
    updateEmployee(
      employee.id,
      { status: nextStatus },
      `تغییر وضعیت به ${EMPLOYEE_STATUS_LABELS[nextStatus]} از صفحه پرونده`
    );
  };

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow={`منابع انسانی · پرونده جامع کارمند`}
        title={employee.fullName}
        subtitle="نمای جامع ۳۶۰ درجه شامل مشخصات شغلی، تاریخچه همکاری، قراردادها، اسناد، حضور و مرخصی، عملکرد و آموزش."
        meta={`کد پرسنلی ${employee.employeeCode} · ${department?.name ?? 'بدون واحد'} · ${position?.title ?? 'بدون سمت'}`}
        backTo="/hrm/employees"
        backLabel="بازگشت به کارکنان"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <OceanStatusBadge tone={statusTone} label={EMPLOYEE_STATUS_LABELS[employee.status]} />
            {employee.status === 'preboarding' && (
              <OceanButton
                size="sm"
                variant="secondary"
                icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                onClick={() => handleQuickStatus('active')}
              >
                فعال‌سازی همکاری
              </OceanButton>
            )}
            {(employee.status === 'terminated' || employee.status === 'archived') && (
              <OceanButton
                size="sm"
                variant="secondary"
                icon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={() =>
                  v2.rehireEmployee({
                    employeeId: employee.id,
                    rehireDate: new Date().toISOString().slice(0, 10),
                    employmentType: employee.employmentType,
                    departmentId: employee.departmentId,
                    positionId: employee.positionId,
                    reason: 'استخدام مجدد از صفحه پرونده ۳۶۰ درجه با حفظ سوابق قبلی',
                  })
                }
              >
                استخدام مجدد (دوره #{toPersianDigits(empEngagements.length + 1)})
              </OceanButton>
            )}
            <OceanButton
              size="sm"
              variant="secondary"
              icon={<FileText className="w-3.5 h-3.5" />}
              onClick={() => navigate(`/hrm/contracts/new?employeeId=${employee.id}`)}
            >
              قرارداد جدید
            </OceanButton>
            <OceanButton
              size="sm"
              variant="primary"
              icon={<Edit3 className="w-4 h-4" />}
              onClick={() => navigate(`/hrm/employees/${employee.id}/edit`)}
            >
              ویرایش کامل پرونده
            </OceanButton>
          </div>
        }
      />

      {/* 360° Operational KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>قرارداد فعال</span>
            <FileText className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {kpiMetrics.activeContractNumber ?? 'ثبت نشده'}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            {kpiMetrics.activeContractEndJalali
              ? `پایان: ${kpiMetrics.activeContractEndJalali} · ${toPersianDigits(kpiMetrics.totalContractsCount)} قرارداد`
              : 'هنوز قراردادی فعال نشده است'}
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>مجموع مانده مرخصی</span>
            <CalendarDays className="w-4 h-4 text-[var(--tadbir-success-fg)]" />
          </div>
          <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(kpiMetrics.totalAvailableLeaveDays)} روز
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            {toPersianDigits(empLeaves.length)} درخواست مرخصی ثبت‌شده
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>کارکرد ثبت‌شده حضور</span>
            <Clock className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(kpiMetrics.recordedAttendanceHours)} ساعت
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            در {toPersianDigits(kpiMetrics.attendanceRecordsCount)} رکورد تردد
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>آخرین امتیاز عملکرد</span>
            <Award className="w-4 h-4 text-[var(--tadbir-warning-fg)]" />
          </div>
          <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {kpiMetrics.latestReviewScorePercent !== null
              ? `${toPersianDigits(kpiMetrics.latestReviewScorePercent)}٪`
              : 'ثبت نشده'}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            {toPersianDigits(kpiMetrics.reviewsCount)} دوره ارزیابی · {toPersianDigits(empTrainings.length)} دوره آموزشی
          </p>
        </OceanWidget>
      </div>

      {/* White-boxed Capsule Tabs */}
      <OceanSegmentedTabs
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as ProfileTab)}
        ariaLabel="بخش‌های پرونده ۳۶۰ درجه کارمند"
        tabs={[
          { id: 'overview', label: 'اطلاعات پایه و سوابق', count: empHistory.length },
          {
            id: 'contracts_docs',
            label: 'قراردادها و اسناد',
            count: empContracts.length + empDocs.length,
          },
          {
            id: 'attendance_leave',
            label: 'حضور و مرخصی',
            count: empAttendance.length + empLeaves.length,
          },
          {
            id: 'performance_training',
            label: 'عملکرد و آموزش',
            count: empReviews.length + empTrainings.length,
          },
        ]}
      />

      {/* Tab 1: Overview, Core Info & Employment History */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
            <OceanPanel className="space-y-1.5 py-3.5">
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                واحد و سمت
              </p>
              <p className="text-[14px] font-bold text-[var(--tadbir-text-primary)]">
                {position?.title ?? 'تعیین نشده'}
              </p>
              <p className="text-[12px] text-[var(--tadbir-text-secondary)]">
                {department?.name ?? 'بدون واحد'} · {EMPLOYMENT_TYPE_LABELS[employee.employmentType]}
              </p>
            </OceanPanel>

            <OceanPanel className="space-y-1.5 py-3.5">
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                گزارش‌دهی و تیم
              </p>
              <p className="text-[14px] font-bold text-[var(--tadbir-text-primary)]">
                مدیر:{' '}
                {manager ? (
                  <Link
                    to={`/hrm/employees/${manager.id}`}
                    className="text-[var(--tadbir-primary-text)] hover:underline"
                  >
                    {manager.fullName}
                  </Link>
                ) : (
                  'مدیریت مستقیم'
                )}
              </p>
              <p className="text-[12px] text-[var(--tadbir-text-secondary)]">
                زیرمجموعه مستقیم: {toPersianDigits(directReports.length)} نفر
              </p>
            </OceanPanel>

            <OceanPanel className="space-y-1.5 py-3.5">
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-[var(--tadbir-success-fg)]" />
                شروع همکاری
              </p>
              <p className="text-[14px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
                {formatHrmDateJalali(employee.startDate)}
              </p>
              <p className="text-[12px] text-[var(--tadbir-text-secondary)]">
                {WORK_MODE_LABELS[employee.workMode]} · {employee.locationLabel}
              </p>
            </OceanPanel>

            <OceanPanel className="space-y-1.5 py-3.5">
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                اتصال حساب کاربری
              </p>
              <p className="text-[14px] font-bold text-[var(--tadbir-text-primary)]">
                {employee.linkedUserId ? 'متصل به سلف‌سرویس' : 'پرونده مستقل پرسنلی'}
              </p>
              <p className="text-[12px] text-[var(--tadbir-text-secondary)]">
                {employee.linkedUserId
                  ? `شناسه حساب: ${employee.linkedUserId}`
                  : 'بدون اتصال مستقیم به حساب کاربری'}
              </p>
            </OceanPanel>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
            <OceanPanel className="space-y-4">
              <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] pb-2.5 border-b border-[var(--tadbir-border-subtle)]">
                مشخصات تماس و پرونده
              </h3>
              <div className="space-y-2.5 text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" /> ایمیل کاری
                  </span>
                  <span dir="ltr" className="font-mono text-[var(--tadbir-text-primary)]">
                    {employee.workEmail || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" /> تلفن کاری
                  </span>
                  <span dir="ltr" className="tabular-nums text-[var(--tadbir-text-primary)]">
                    {employee.workPhone || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" /> محل خدمت
                  </span>
                  <span className="text-[var(--tadbir-text-primary)]">
                    {employee.locationLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--tadbir-text-muted)]">تاریخ استخدام</span>
                  <span className="tabular-nums text-[var(--tadbir-text-primary)]">
                    {formatHrmDateJalali(employee.hireDate)}
                  </span>
                </div>
                {employee.terminationDate && (
                  <div className="flex items-center justify-between gap-2 text-[var(--tadbir-error-fg)]">
                    <span>تاریخ خاتمه همکاری</span>
                    <span className="tabular-nums font-semibold">
                      {formatHrmDateJalali(employee.terminationDate)}
                    </span>
                  </div>
                )}
              </div>

              {employee.bioNotes && (
                <div className="rounded-[12px] bg-[var(--tadbir-surface-subtle)] p-3 text-[12px] text-[var(--tadbir-text-secondary)] leading-relaxed">
                  {employee.bioNotes}
                </div>
              )}

              {employee.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {employee.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-0.5 rounded-[8px] bg-[var(--tadbir-info-bg)] text-[11px] font-medium text-[var(--tadbir-info-fg)]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {visibleCustomFields.length > 0 && (
                <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] space-y-2.5">
                  <p className="text-[12px] font-bold text-[var(--tadbir-text-primary)]">
                    فیلدهای سفارشی پرونده
                  </p>
                  {visibleCustomFields.map((cf) => {
                    const saved = v2.customFieldValues.find(
                      (val) => val.employeeId === employee.id && val.fieldDefId === cf.id
                    );
                    const currentVal = customDrafts[cf.id] ?? saved?.value ?? '';
                    return (
                      <div key={cf.id} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[var(--tadbir-text-muted)]">{cf.label}</span>
                          {cf.confidential && <OceanStatusBadge tone="warning" label="محرمانه" />}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {cf.fieldType === 'date' ? (
                            <div className="flex-1">
                              <HrmJalaliDatePicker
                                size="sm"
                                value={currentVal}
                                onChange={(iso) =>
                                  setCustomDrafts((prev) => ({ ...prev, [cf.id]: iso }))
                                }
                              />
                            </div>
                          ) : (
                            <OceanInput
                              type={cf.fieldType === 'number' ? 'number' : 'text'}
                              value={currentVal}
                              onChange={(e) =>
                                setCustomDrafts((prev) => ({ ...prev, [cf.id]: e.target.value }))
                              }
                              placeholder={`مقدار ${cf.label}...`}
                            />
                          )}
                          <OceanButton
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              v2.setCustomEmployeeFieldValue(employee.id, cf.id, currentVal)
                            }
                          >
                            ثبت
                          </OceanButton>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </OceanPanel>

            <OceanPanel className="xl:col-span-2 space-y-4">
              <div className="flex items-center justify-between pb-2.5 border-b border-[var(--tadbir-border-subtle)]">
                <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] flex items-center gap-2">
                  <History className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                  تاریخچه رویدادهای شغلی
                </h3>
                <span className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                  {toPersianDigits(empHistory.length)} رویداد ثبت‌شده
                </span>
              </div>

              {empHistory.length === 0 ? (
                <p className="text-[12.5px] text-[var(--tadbir-text-muted)] py-6 text-center">
                  هنوز رویداد تاریخی برای این کارمند ثبت نشده است.
                </p>
              ) : (
                <div className="space-y-3">
                  {empHistory.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <OceanStatusBadge tone="info" label={HISTORY_EVENT_LABELS[ev.eventType]} />
                          <span className="text-[13px] font-semibold text-[var(--tadbir-text-primary)]">
                            {ev.summary}
                          </span>
                        </div>
                        {(ev.previousValue || ev.newValue) && (
                          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                            {ev.previousValue ? `قبلی: ${ev.previousValue} ← ` : ''}
                            {ev.newValue ? `جدید: ${ev.newValue}` : ''}
                          </p>
                        )}
                      </div>
                      <div className="text-[11.5px] text-[var(--tadbir-text-muted)] shrink-0 text-left">
                        <div className="tabular-nums font-medium">
                          {formatHrmDateJalali(ev.effectiveDate)}
                        </div>
                        <div>توسط {ev.actorName}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {empEngagements.length > 0 && (
                <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] space-y-2">
                  <p className="text-[12.5px] font-bold text-[var(--tadbir-text-primary)]">
                    دوره‌های همکاری ثبت‌شده ({toPersianDigits(empEngagements.length)} دوره)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11.5px]">
                    {empEngagements.map((eng) => (
                      <div
                        key={eng.id}
                        className="p-2.5 rounded-[12px] bg-[var(--tadbir-surface-subtle)] flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-semibold text-[var(--tadbir-text-primary)]">
                            دوره #{toPersianDigits(eng.engagementNumber)} —{' '}
                            {EMPLOYMENT_TYPE_LABELS[eng.employmentType]}
                          </p>
                          <p className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums">
                            {formatHrmDateJalali(eng.startDate)} تا{' '}
                            {eng.endDate ? formatHrmDateJalali(eng.endDate) : 'ادامه دارد'}
                          </p>
                        </div>
                        <OceanStatusBadge
                          tone={
                            eng.status === 'active'
                              ? 'success'
                              : eng.status === 'ended'
                                ? 'neutral'
                                : 'info'
                          }
                          label={
                            eng.status === 'active'
                              ? 'فعال'
                              : eng.status === 'ended'
                                ? 'پایان‌یافته'
                                : 'پیش از شروع'
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {empPositionAssignments.length > 0 && (
                <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] space-y-2">
                  <p className="text-[12.5px] font-bold text-[var(--tadbir-text-primary)]">
                    تاریخچه انتصاب سمت‌ها ({toPersianDigits(empPositionAssignments.length)} سابقه)
                  </p>
                  <div className="space-y-1.5 text-[11.5px]">
                    {empPositionAssignments.map((pa) => {
                      const pos = positions.find((p) => p.id === pa.positionId);
                      const dept = departments.find((d) => d.id === pa.departmentId);
                      return (
                        <div
                          key={pa.id}
                          className="p-2.5 rounded-[12px] border border-[var(--tadbir-border-subtle)] flex items-center justify-between gap-2"
                        >
                          <span>
                            <strong>{pos?.title ?? '—'}</strong> ({dept?.name ?? '—'}) ·{' '}
                            {formatHrmDateJalali(pa.effectiveFrom)} تا{' '}
                            {pa.effectiveTo ? formatHrmDateJalali(pa.effectiveTo) : 'ادامه دارد'}
                          </span>
                          <OceanStatusBadge
                            tone={pa.effectiveTo === null ? 'success' : 'neutral'}
                            label={POSITION_ASSIGNMENT_TYPE_LABELS[pa.assignmentType]}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </OceanPanel>
          </div>
        </div>
      )}

      {/* Tab 2: Contracts, Revisions, Documents & Lifecycle Checklists */}
      {activeTab === 'contracts_docs' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <OceanPanel className="space-y-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--tadbir-border-subtle)]">
              <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                قراردادهای همکاری ({toPersianDigits(empContracts.length)})
              </h3>
              <OceanButton
                size="sm"
                variant="primary"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => navigate(`/hrm/contracts/new?employeeId=${employee.id}`)}
              >
                ثبت قرارداد جدید
              </OceanButton>
            </div>
            {empContracts.length === 0 ? (
              <p className="text-[12.5px] text-[var(--tadbir-text-muted)]">
                هنوز قراردادی برای این کارمند ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-2.5">
                {empContracts.map((ctr) => (
                  <div
                    key={ctr.id}
                    className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-[var(--tadbir-text-primary)]">
                        {ctr.title} ({ctr.contractNumber})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <OceanStatusBadge
                          tone={ctr.status === 'active' ? 'success' : 'neutral'}
                          label={CONTRACT_STATUS_LABELS[ctr.status]}
                        />
                        <OceanButton
                          size="xs"
                          variant="secondary"
                          icon={<FileEdit className="w-3 h-3" />}
                          onClick={() => navigate(`/hrm/contracts/${ctr.id}/edit`)}
                        >
                          ویرایش
                        </OceanButton>
                      </div>
                    </div>
                    <p className="text-[11.5px] text-[var(--tadbir-text-secondary)] tabular-nums">
                      شروع: {formatHrmDateJalali(ctr.startDate)} · پایان:{' '}
                      {ctr.endDate ? formatHrmDateJalali(ctr.endDate) : 'نامحدود'} ·{' '}
                      {toPersianDigits(ctr.weeklyHours)} ساعت/هفته
                    </p>
                    <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                      {ctr.fictionalCompensationSummary}
                    </p>
                  </div>
                ))}

                {empContractRevisions.length > 0 && (
                  <div className="pt-2 border-t border-[var(--tadbir-border-subtle)] space-y-1.5 text-[11.5px]">
                    <p className="font-semibold text-[var(--tadbir-text-primary)]">
                      نسخه‌های قفل‌شده قرارداد ({toPersianDigits(empContractRevisions.length)} نسخه)
                    </p>
                    {empContractRevisions.map((rev) => (
                      <div
                        key={rev.id}
                        className="p-2 rounded-[10px] bg-[var(--tadbir-surface-subtle)] flex items-center justify-between gap-2"
                      >
                        <span>
                          نسخه {toPersianDigits(rev.revisionNumber)} —{' '}
                          {rev.termsSnapshot.contractNumber}
                        </span>
                        <span className="text-[var(--tadbir-text-muted)] tabular-nums">
                          {formatHrmDateJalali(rev.frozenAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </OceanPanel>

          <div className="space-y-5">
            <OceanPanel className="space-y-4">
              <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] pb-2 border-b border-[var(--tadbir-border-subtle)]">
                اسناد و پیوست‌های پرسنلی ({toPersianDigits(empDocs.length)})
              </h3>
              <div className="space-y-2">
                {empDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="rounded-[12px] border border-[var(--tadbir-border-subtle)] p-3 flex items-center justify-between gap-2 text-[12px]"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--tadbir-text-primary)] truncate">
                        {doc.title}
                      </p>
                      <p className="text-[11px] text-[var(--tadbir-text-muted)] truncate" dir="ltr">
                        {doc.fileName}
                      </p>
                    </div>
                    <OceanStatusBadge
                      tone="info"
                      label={DOCUMENT_VISIBILITY_LABELS[doc.visibility]}
                    />
                  </div>
                ))}
              </div>
              <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <OceanField label="عنوان سند">
                    <OceanInput
                      value={newDocTitle}
                      onChange={(e) => setNewDocTitle(e.target.value)}
                      placeholder="مثلاً گواهی دوره تخصصی"
                    />
                  </OceanField>
                  <OceanField label="نام فایل پیوست">
                    <OceanInput
                      dir="ltr"
                      value={newDocFile}
                      onChange={(e) => setNewDocFile(e.target.value)}
                      placeholder="certificate-1405.pdf"
                    />
                  </OceanField>
                </div>
                <OceanButton
                  size="sm"
                  variant="secondary"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => {
                    if (!newDocTitle.trim() || !newDocFile.trim()) return;
                    addEmployeeDocument({
                      employeeId: employee.id,
                      title: newDocTitle,
                      category: 'general_hr',
                      fileName: newDocFile,
                      mimeType: 'application/pdf',
                      sizeKb: 160,
                      damAssetRef: `dam://${activeWorkspace.slug}/hr/${newDocFile}`,
                      visibility: 'employee_self_and_hr',
                      expiresAt: null,
                    });
                    setNewDocTitle('');
                    setNewDocFile('');
                  }}
                >
                  افزودن سند به پرونده
                </OceanButton>
              </div>
            </OceanPanel>

            <OceanPanel className="space-y-4">
              <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                چک‌لیست آغاز و خاتمه همکاری ({toPersianDigits(empProcesses.length)})
              </h3>
              {empProcesses.length === 0 ? (
                <p className="text-[12.5px] text-[var(--tadbir-text-muted)]">
                  فرآیند آغاز یا خاتمه همکاری برای این کارمند ثبت نشده است.
                </p>
              ) : (
                empProcesses.map((proc) => (
                  <div
                    key={proc.id}
                    className="rounded-[12px] border border-[var(--tadbir-border-subtle)] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-bold text-[var(--tadbir-text-primary)]">
                        {proc.title}
                      </span>
                      <OceanStatusBadge
                        tone={proc.status === 'completed' ? 'success' : 'info'}
                        label={proc.kind === 'onboarding' ? 'آغاز همکاری' : 'خاتمه همکاری'}
                      />
                    </div>
                    <div className="space-y-1.5">
                      {proc.steps.map((step) => (
                        <div
                          key={step.id}
                          className="p-1.5 rounded-[10px] hover:bg-[var(--tadbir-surface-hover)]"
                        >
                          <Checkbox
                            checked={step.status === 'completed'}
                            onChange={() => toggleProcessStep(proc.id, step.id)}
                            label={step.title}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </OceanPanel>
          </div>
        </div>
      )}

      {/* Tab 3: Attendance, Schedules, Timesheets & Leave Balances */}
      {activeTab === 'attendance_leave' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {leaveTypes.map((lt) => {
              const eff = getEffectiveLeaveBalance(employee.id, lt.id, 2026);
              const ledger = v2.getLeaveLedgerSummary(employee.id, lt.id, 2026);
              return (
                <OceanWidget key={lt.id} className="space-y-1.5">
                  <p className="text-[13px] font-bold text-[var(--tadbir-text-primary)]">
                    {lt.name}
                  </p>
                  <p className="text-[22px] font-bold text-[var(--tadbir-primary-text)] tabular-nums">
                    {toPersianDigits(ledger.availableDays)} روز مانده
                  </p>
                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                    استحقاق کل: {toPersianDigits(ledger.openingDays + ledger.accruedDays)} · مصرف:{' '}
                    {toPersianDigits(ledger.netConsumedDays)} · در انتظار:{' '}
                    {toPersianDigits(eff.pendingDays)}
                  </p>
                </OceanWidget>
              );
            })}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <OceanPanel className="space-y-3">
              <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] pb-2 border-b border-[var(--tadbir-border-subtle)]">
                سوابق درخواست‌های مرخصی ({toPersianDigits(empLeaves.length)})
              </h3>
              {empLeaves.length === 0 ? (
                <p className="text-[12.5px] text-[var(--tadbir-text-muted)]">
                  درخواست مرخصی ثبت نشده است.
                </p>
              ) : (
                <div className="space-y-2">
                  {empLeaves.map((lr) => {
                    const lt = leaveTypes.find((x) => x.id === lr.leaveTypeId);
                    return (
                      <div
                        key={lr.id}
                        className="rounded-[12px] border border-[var(--tadbir-border-subtle)] p-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
                      >
                        <div>
                          <span className="font-semibold text-[var(--tadbir-text-primary)]">
                            {lt?.name}
                          </span>{' '}
                          <span className="text-[var(--tadbir-text-muted)] tabular-nums">
                            ({formatHrmDateJalali(lr.startDate)} تا {formatHrmDateJalali(lr.endDate)} ·{' '}
                            {toPersianDigits(lr.requestedWorkingDays)} روز کاری)
                          </span>
                        </div>
                        <OceanStatusBadge
                          tone={
                            lr.status === 'approved'
                              ? 'success'
                              : lr.status === 'rejected'
                                ? 'danger'
                                : 'info'
                          }
                          label={LEAVE_STATUS_LABELS[lr.status]}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </OceanPanel>

            <OceanPanel className="space-y-4">
              <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] pb-2 border-b border-[var(--tadbir-border-subtle)] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                برنامه کاری، سوابق حضور و تایم‌شیت
              </h3>

              <div className="space-y-2">
                <p className="text-[12px] font-semibold text-[var(--tadbir-text-secondary)]">
                  برنامه‌های کاری تخصیص‌یافته ({toPersianDigits(empSchedules.length)})
                </p>
                {empSchedules.map((asgn) => {
                  const sch = workSchedules.find((s) => s.id === asgn.scheduleId);
                  return (
                    <div
                      key={asgn.id}
                      className="rounded-[12px] bg-[var(--tadbir-surface-subtle)] px-3 py-2 text-[12px] flex items-center justify-between"
                    >
                      <span className="font-semibold text-[var(--tadbir-text-primary)]">
                        {sch?.name ?? asgn.scheduleId}
                      </span>
                      <span className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                        {formatHrmDateJalali(asgn.effectiveFrom)} تا{' '}
                        {asgn.effectiveTo ? formatHrmDateJalali(asgn.effectiveTo) : 'فعال'}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2 pt-1">
                <p className="text-[12px] font-semibold text-[var(--tadbir-text-secondary)]">
                  آخرین رکوردهای حضور ({toPersianDigits(empAttendance.length)})
                </p>
                {empAttendance.slice(0, 6).map((att) => (
                  <div
                    key={att.id}
                    className="rounded-[12px] border border-[var(--tadbir-border-subtle)] px-3 py-2 text-[12px] flex items-center justify-between gap-2"
                  >
                    <span className="tabular-nums font-medium text-[var(--tadbir-text-primary)]">
                      {formatHrmDateJalali(att.date)} ({att.checkInTime ?? '—'} تا{' '}
                      {att.checkOutTime ?? '—'})
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[var(--tadbir-text-muted)] tabular-nums">
                        {toPersianDigits(att.workedMinutes)} دقیقه
                      </span>
                      <OceanStatusBadge
                        tone={att.status === 'present' ? 'success' : 'warning'}
                        label={ATTENDANCE_STATUS_LABELS[att.status]}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {empTimesheets.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="text-[12px] font-semibold text-[var(--tadbir-text-secondary)]">
                    تایم‌شیت پروژه‌ها ({toPersianDigits(empTimesheets.length)})
                  </p>
                  {empTimesheets.slice(0, 4).map((ts) => (
                    <div
                      key={ts.id}
                      className="rounded-[12px] border border-[var(--tadbir-border-subtle)] px-3 py-2 text-[12px] flex items-center justify-between gap-2"
                    >
                      <span className="truncate font-medium text-[var(--tadbir-text-primary)]">
                        {ts.projectRef}
                      </span>
                      <span className="tabular-nums text-[var(--tadbir-text-muted)] shrink-0">
                        {toPersianDigits(ts.durationMinutes)} دقیقه
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </OceanPanel>
          </div>
        </div>
      )}

      {/* Tab 4: Performance, Goals, Skills & Trainings */}
      {activeTab === 'performance_training' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <OceanPanel className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--tadbir-border-subtle)]">
              <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] flex items-center gap-2">
                <Award className="w-4 h-4 text-[var(--tadbir-warning-fg)]" />
                ارزیابی‌های عملکرد ({toPersianDigits(empReviews.length)})
              </h3>
              <OceanButton
                size="sm"
                variant="primary"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => navigate(`/hrm/performance/new?employeeId=${employee.id}`)}
              >
                ثبت ارزیابی جدید
              </OceanButton>
            </div>
            {empReviews.length === 0 ? (
              <p className="text-[12.5px] text-[var(--tadbir-text-muted)]">
                هنوز ارزیابی عملکردی ثبت نشده است.
              </p>
            ) : (
              empReviews.map((rev) => {
                const cycle = reviewCycles.find((c) => c.id === rev.cycleId);
                const auth = v2.getAuthoritativeScore(rev.id);
                return (
                  <div
                    key={rev.id}
                    className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-[var(--tadbir-text-primary)]">
                        {cycle?.name ?? 'چرخه ارزیابی'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {auth.isFrozenSnapshot && (
                          <OceanStatusBadge tone="success" label="قفل‌شده" />
                        )}
                        <OceanStatusBadge tone="info" label={REVIEW_STATUS_LABELS[rev.status]} />
                        <OceanButton
                          size="xs"
                          variant="secondary"
                          onClick={() => navigate(`/hrm/performance/${rev.id}/edit`)}
                        >
                          جزئیات و ویرایش
                        </OceanButton>
                      </div>
                    </div>
                    <p className="text-[13px] font-bold text-[var(--tadbir-primary-text)] tabular-nums">
                      امتیاز معتبر:{' '}
                      {auth.scorePercent !== null
                        ? `${toPersianDigits(auth.scorePercent)}٪`
                        : 'نامشخص'}
                    </p>
                    <p className="text-[12px] text-[var(--tadbir-text-secondary)]">
                      {rev.managerSummary}
                    </p>
                  </div>
                );
              })
            )}

            <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] space-y-2.5">
              <h4 className="text-[13px] font-bold text-[var(--tadbir-text-primary)]">
                مهارت‌ها و دوره‌های آموزشی
              </h4>
              <div className="flex flex-wrap gap-2">
                {empSkills.map((es) => {
                  const sk = skills.find((s) => s.id === es.skillId);
                  return (
                    <span
                      key={es.id}
                      className="px-2.5 py-1 rounded-[10px] bg-[var(--tadbir-info-bg)] text-[var(--tadbir-info-fg)] text-[11.5px] font-medium"
                    >
                      {sk?.name} · {PROFICIENCY_LABELS[es.level]}
                    </span>
                  );
                })}
              </div>
              {empTrainings.map((tr) => (
                <div
                  key={tr.id}
                  className="rounded-[12px] bg-[var(--tadbir-surface-subtle)] px-3 py-2 text-[12px] flex items-center justify-between"
                >
                  <span className="font-medium text-[var(--tadbir-text-primary)]">{tr.title}</span>
                  <span className="text-[11px] text-[var(--tadbir-text-muted)]">
                    {tr.providerLabel}
                  </span>
                </div>
              ))}
            </div>
          </OceanPanel>

          <OceanPanel className="space-y-4">
            <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] pb-2 border-b border-[var(--tadbir-border-subtle)] flex items-center gap-2">
              <Target className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              اهداف فردی و توسعه ({toPersianDigits(empGoals.length)})
            </h3>
            <div className="space-y-2.5">
              {empGoals.map((g) => (
                <div
                  key={g.id}
                  className="rounded-[12px] border border-[var(--tadbir-border-subtle)] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[var(--tadbir-text-primary)]">
                      {g.title}
                    </span>
                    <span className="text-[12px] font-bold text-[var(--tadbir-primary-text)] tabular-nums">
                      {toPersianDigits(g.progressPercent)}٪
                    </span>
                  </div>
                  {g.linkedWorkspaceGoalRef && (
                    <p className="text-[11px] text-[var(--tadbir-text-muted)]">
                      متصل به هدف فضا: {g.linkedWorkspaceGoalRef}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] space-y-2.5">
              <p className="text-[12px] font-semibold text-[var(--tadbir-text-primary)]">
                افزودن هدف جدید برای این کارمند
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <OceanField label="عنوان هدف">
                  <OceanInput
                    value={newGoalTitle}
                    onChange={(e) => setNewGoalTitle(e.target.value)}
                    placeholder="مثلاً ارتقای کیفیت تحویل اسپرینت"
                  />
                </OceanField>
                <OceanField label="مرجع هدف فضای کاری (اختیاری)">
                  <OceanInput
                    value={newGoalRef}
                    onChange={(e) => setNewGoalRef(e.target.value)}
                    placeholder="WS-GOAL-03"
                  />
                </OceanField>
              </div>
              <OceanButton
                size="sm"
                variant="secondary"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => {
                  if (!newGoalTitle.trim()) return;
                  addEmployeeGoal({
                    employeeId: employee.id,
                    title: newGoalTitle,
                    description: 'ثبت مستقیم از پرونده کارمند',
                    periodLabel: 'فصل جاری',
                    progressPercent: 15,
                    linkedWorkspaceGoalRef: newGoalRef || null,
                    dueDate: new Date().toISOString().slice(0, 10),
                  });
                  setNewGoalTitle('');
                  setNewGoalRef('');
                }}
              >
                ثبت هدف جدید
              </OceanButton>
            </div>
          </OceanPanel>
        </div>
      )}
    </PageSurface>
  );
};
