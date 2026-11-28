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
  OceanSelect,
  OceanStatusBadge,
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

type ProfileTab = 'overview' | 'contracts_time' | 'leave' | 'performance' | 'documents';

/**
 * Dedicated full-page 360° Employee Profile View.
 * Shows full employment history, org hierarchy, contracts, attendance, leave balances,
 * performance reviews, goals, skills, onboarding/offboarding steps, and documents.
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
    createOrRenewContract,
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

  if (!employee) {
    return (
      <PageSurface className="space-y-4">
        <PageHeader
          title="پرونده کارمند یافت نشد"
          backTo="/hrm"
          backLabel="بازگشت به منابع انسانی"
        />
        <OceanPanel className="py-10 text-center space-y-3">
          <p className="text-[14px] font-semibold text-[var(--ocean-ink)]">
            پرونده درخواستی در فضای کاری «{activeWorkspace.name}» وجود ندارد.
          </p>
          <OceanButton onClick={() => navigate('/hrm')}>بازگشت به مرکز منابع انسانی</OceanButton>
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
  const empContracts = contracts.filter((c) => c.employeeId === employee.id);
  const empSchedules = scheduleAssignments.filter((a) => a.employeeId === employee.id);
  const empAttendance = attendanceRecords.filter((a) => a.employeeId === employee.id);
  const empTimesheets = timesheetEntries.filter((t) => t.employeeId === employee.id);
  const empLeaves = leaveRequests.filter((l) => l.employeeId === employee.id);
  const empReviews = performanceReviews.filter((r) => r.employeeId === employee.id);
  const empGoals = employeeGoals.filter((g) => g.employeeId === employee.id);
  const empSkills = employeeSkills.filter((s) => s.employeeId === employee.id);
  const empTrainings = trainings.filter((t) => t.employeeId === employee.id);
  const empDocs = documents.filter((d) => d.employeeId === employee.id);
  const empProcesses = onboardingProcesses.filter((p) => p.employeeId === employee.id);
  const empEngagements = v2.engagements.filter((eg) => eg.employeeId === employee.id);
  const empPositionAssignments = v2.positionAssignments.filter((pa) => pa.employeeId === employee.id);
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
      `تغییر سریع وضعیت به ${EMPLOYEE_STATUS_LABELS[nextStatus]} از صفحه پرونده`
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${employee.fullName}`}
        subtitle="پرونده جامع ۳۶۰ درجه کارمند شامل تاریخچه شغلی، ساختار گزارش‌دهی، قراردادها، حضور، مرخصی، ارزیابی عملکرد و اسناد."
        meta={`کد پرسنلی ${employee.employeeCode} · ${department?.name ?? 'بدون واحد'} · ${position?.title ?? 'بدون سمت'}`}
        backTo="/hrm"
        backLabel="بازگشت به مرکز منابع انسانی"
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
                    reason: 'استخدام مجدد از صفحه پرونده ۳۶۰ درجه (حفظ سوابق قبلی)',
                  })
                }
              >
                استخدام مجدد (دوره #{toPersianDigits(empEngagements.length + 1)})
              </OceanButton>
            )}
            {employee.status !== 'archived' && (
              <OceanButton
                size="sm"
                variant="secondary"
                onClick={() => handleQuickStatus('archived')}
              >
                بایگانی
              </OceanButton>
            )}
            <OceanButton
              variant="primary"
              icon={<Edit3 className="w-4 h-4" />}
              onClick={() => navigate(`/hrm/employees/${employee.id}/edit`)}
            >
              ویرایش کامل پرونده
            </OceanButton>
          </div>
        }
        tabs={
          <OceanSegmentedTabs
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as ProfileTab)}
            tabs={[
              { id: 'overview', label: 'نمای کلی و تاریخچه', count: empHistory.length },
              { id: 'contracts_time', label: 'قرارداد، شیفت و حضور', count: empContracts.length },
              { id: 'leave', label: 'مرخصی و مانده‌ها', count: empLeaves.length },
              { id: 'performance', label: 'عملکرد، اهداف و مهارت', count: empReviews.length + empGoals.length },
              { id: 'documents', label: 'اسناد و چک‌لیست‌ها', count: empDocs.length + empProcesses.length },
            ]}
          />
        }
      />

      {/* Profile Header Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <OceanPanel className="space-y-1.5 py-3.5">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)] flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-[#2563EB]" />
            واحد و سمت
          </p>
          <p className="text-[14px] font-bold text-[var(--ocean-ink)]">{position?.title ?? 'تعیین نشده'}</p>
          <p className="text-[12px] text-[var(--ocean-ink-secondary)]">
            {department?.name ?? 'بدون واحد'} · {EMPLOYMENT_TYPE_LABELS[employee.employmentType]}
          </p>
        </OceanPanel>

        <OceanPanel className="space-y-1.5 py-3.5">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)] flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-violet-600" />
            گزارش‌دهی و تیم
          </p>
          <p className="text-[14px] font-bold text-[var(--ocean-ink)]">
            مدیر:{' '}
            {manager ? (
              <Link to={`/hrm/employees/${manager.id}`} className="text-[#2563EB] hover:underline">
                {manager.fullName}
              </Link>
            ) : (
              'مدیریت مستقیم'
            )}
          </p>
          <p className="text-[12px] text-[var(--ocean-ink-secondary)]">
            زیرمجموعه مستقیم: {toPersianDigits(directReports.length)} نفر
          </p>
        </OceanPanel>

        <OceanPanel className="space-y-1.5 py-3.5">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)] flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-emerald-600" />
            تاریخ‌های همکاری
          </p>
          <p className="text-[14px] font-bold text-[var(--ocean-ink)] tabular-nums" dir="ltr">
            {employee.startDate}
          </p>
          <p className="text-[12px] text-[var(--ocean-ink-secondary)]">
            {WORK_MODE_LABELS[employee.workMode]} · {employee.locationLabel}
          </p>
        </OceanPanel>

        <OceanPanel className="space-y-1.5 py-3.5">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
            اتصال حساب تدبیر
          </p>
          <p className="text-[14px] font-bold text-[var(--ocean-ink)]">
            {employee.linkedUserId ? 'متصل (سلف‌سرویس فعال)' : 'مجزا از حساب کاربری'}
          </p>
          <p className="text-[12px] text-[var(--ocean-ink-secondary)]">
            {employee.linkedUserId
              ? `شناسه کاربر: ${employee.linkedUserId}`
              : 'بدون ایجاد خودکار User تدبیر'}
          </p>
        </OceanPanel>
      </div>

      {/* Tab 1: Overview & Employment History */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
          <OceanPanel className="space-y-4">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] pb-2.5 border-b border-[var(--ocean-border-subtle)]">
              مشخصات تماس و پرونده
            </h3>
            <div className="space-y-2.5 text-[12.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--ocean-ink-muted)] flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" /> ایمیل کاری
                </span>
                <span dir="ltr" className="font-mono text-[var(--ocean-ink)]">
                  {employee.workEmail || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--ocean-ink-muted)] flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" /> تلفن کاری
                </span>
                <span dir="ltr" className="tabular-nums text-[var(--ocean-ink)]">
                  {employee.workPhone || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--ocean-ink-muted)] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" /> محل خدمت
                </span>
                <span className="text-[var(--ocean-ink)]">{employee.locationLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--ocean-ink-muted)]">تاریخ استخدام</span>
                <span dir="ltr" className="tabular-nums text-[var(--ocean-ink)]">
                  {employee.hireDate}
                </span>
              </div>
              {employee.terminationDate && (
                <div className="flex items-center justify-between gap-2 text-rose-600 dark:text-rose-400">
                  <span>تاریخ خاتمه همکاری</span>
                  <span dir="ltr" className="tabular-nums font-semibold">
                    {employee.terminationDate}
                  </span>
                </div>
              )}
            </div>

            {employee.bioNotes && (
              <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3 text-[12px] text-[var(--ocean-ink-secondary)] leading-relaxed">
                {employee.bioNotes}
              </div>
            )}

            {employee.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {employee.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-0.5 rounded-lg bg-[#EFF4FD] dark:bg-white/10 text-[11px] font-medium text-[#2563EB] dark:text-blue-300"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {/* Custom Employee Fields (respects confidential role matrix) */}
            {visibleCustomFields.length > 0 && (
              <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-2">
                <p className="text-[12px] font-bold text-[var(--ocean-ink)]">فیلدهای سفارشی پرونده</p>
                {visibleCustomFields.map((cf) => {
                  const saved = v2.customFieldValues.find(
                    (val) => val.employeeId === employee.id && val.fieldDefId === cf.id
                  );
                  const currentVal = customDrafts[cf.id] ?? saved?.value ?? '';
                  return (
                    <div key={cf.id} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--ocean-ink-muted)]">{cf.label}</span>
                        {cf.confidential && <OceanStatusBadge tone="warning" label="محرمانه HR" />}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <OceanInput
                          type={cf.fieldType === 'number' ? 'number' : cf.fieldType === 'date' ? 'date' : 'text'}
                          value={currentVal}
                          onChange={(e) =>
                            setCustomDrafts((prev) => ({ ...prev, [cf.id]: e.target.value }))
                          }
                          placeholder={`مقدار ${cf.label}...`}
                        />
                        <OceanButton
                          size="sm"
                          variant="secondary"
                          onClick={() => v2.setCustomEmployeeFieldValue(employee.id, cf.id, currentVal)}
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
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--ocean-border-subtle)]">
              <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                <History className="w-4 h-4 text-[#2563EB]" />
                تاریخچه رویدادهای شغلی (Employment History)
              </h3>
              <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                {toPersianDigits(empHistory.length)} رویداد ثبت‌شده
              </span>
            </div>

            {empHistory.length === 0 ? (
              <p className="text-[12.5px] text-[var(--ocean-ink-muted)] py-6 text-center">
                هنوز رویداد تاریخی برای این کارمند ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-3">
                {empHistory.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-2xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)]/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <OceanStatusBadge tone="info" label={HISTORY_EVENT_LABELS[ev.eventType]} />
                        <span className="text-[13px] font-semibold text-[var(--ocean-ink)]">
                          {ev.summary}
                        </span>
                      </div>
                      {(ev.previousValue || ev.newValue) && (
                        <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                          {ev.previousValue ? `قبلی: ${ev.previousValue} ← ` : ''}
                          {ev.newValue ? `جدید: ${ev.newValue}` : ''}
                        </p>
                      )}
                    </div>
                    <div className="text-[11.5px] text-[var(--ocean-ink-muted)] shrink-0 text-left">
                      <div dir="ltr" className="tabular-nums font-medium">
                        {ev.effectiveDate}
                      </div>
                      <div>توسط {ev.actorName}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {empEngagements.length > 0 && (
              <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-2">
                <p className="text-[12.5px] font-bold text-[var(--ocean-ink)]">
                  دوره‌های همکاری ثبت‌شده ({toPersianDigits(empEngagements.length)} دوره)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11.5px]">
                  {empEngagements.map((eng) => (
                    <div key={eng.id} className="p-2.5 rounded-xl bg-[var(--ocean-surface-muted)] flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[var(--ocean-ink)]">
                          دوره #{toPersianDigits(eng.engagementNumber)} — {EMPLOYMENT_TYPE_LABELS[eng.employmentType]}
                        </p>
                        <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                          {eng.startDate} تا {eng.endDate ?? 'ادامه دارد'}
                        </p>
                      </div>
                      <OceanStatusBadge
                        tone={eng.status === 'active' ? 'success' : eng.status === 'ended' ? 'neutral' : 'info'}
                        label={eng.status === 'active' ? 'فعال' : eng.status === 'ended' ? 'پایان‌یافته' : 'پیش از شروع'}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {empPositionAssignments.length > 0 && (
              <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-2">
                <p className="text-[12.5px] font-bold text-[var(--ocean-ink)]">
                  تاریخچه انتصاب سمت‌ها ({toPersianDigits(empPositionAssignments.length)} سابقه)
                </p>
                <div className="space-y-1.5 text-[11.5px]">
                  {empPositionAssignments.map((pa) => {
                    const pos = positions.find((p) => p.id === pa.positionId);
                    const dept = departments.find((d) => d.id === pa.departmentId);
                    return (
                      <div key={pa.id} className="p-2.5 rounded-xl border border-[var(--ocean-border-subtle)] flex items-center justify-between gap-2">
                        <span>
                          <strong>{pos?.title ?? '—'}</strong> ({dept?.name ?? '—'}) · {pa.effectiveFrom} تا {pa.effectiveTo ?? 'ادامه دارد'}
                        </span>
                        <OceanStatusBadge tone={pa.effectiveTo === null ? 'success' : 'neutral'} label={POSITION_ASSIGNMENT_TYPE_LABELS[pa.assignmentType]} />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </OceanPanel>
        </div>
      )}

      {/* Tab 2: Contracts, Schedules, Attendance & Timesheets */}
      {activeTab === 'contracts_time' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <OceanPanel className="space-y-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--ocean-border-subtle)]">
              <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#2563EB]" />
                قراردادهای همکاری (نمایشی)
              </h3>
              <OceanButton
                size="sm"
                variant="secondary"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() =>
                  createOrRenewContract({
                    employeeId: employee.id,
                    title: empContracts.length > 0 ? `تمدید قرارداد ${employee.fullName}` : `قرارداد همکاری ${employee.fullName}`,
                    employmentType: employee.employmentType,
                    startDate: new Date().toISOString().slice(0, 10),
                    endDate: null,
                    weeklyHours: 40,
                    fictionalCompensationSummary: 'تمدید بسته نمایشی (بدون محاسبه حقوق قانونی)',
                    renewedFromContractId: empContracts[0]?.id ?? null,
                  })
                }
              >
                {empContracts.length > 0 ? 'ثبت تمدید قرارداد' : 'ایجاد قرارداد جدید'}
              </OceanButton>
            </div>
            {empContracts.length === 0 ? (
              <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">قراردادی ثبت نشده است.</p>
            ) : (
              <div className="space-y-2.5">
                {empContracts.map((ctr) => (
                  <div
                    key={ctr.id}
                    className="rounded-xl border border-[var(--ocean-border-subtle)] p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-[var(--ocean-ink)]">
                        {ctr.title} ({ctr.contractNumber})
                      </span>
                      <OceanStatusBadge
                        tone={ctr.status === 'active' ? 'success' : 'neutral'}
                        label={CONTRACT_STATUS_LABELS[ctr.status]}
                      />
                    </div>
                    <p className="text-[11.5px] text-[var(--ocean-ink-secondary)]">
                      شروع: <span dir="ltr">{ctr.startDate}</span> · پایان:{' '}
                      <span dir="ltr">{ctr.endDate ?? 'نامحدود'}</span> · {toPersianDigits(ctr.weeklyHours)} ساعت/هفته
                    </p>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                      {ctr.fictionalCompensationSummary}
                    </p>
                  </div>
                ))}
                {empContractRevisions.length > 0 && (
                  <div className="pt-2 border-t border-[var(--ocean-border-subtle)] space-y-1.5 text-[11.5px]">
                    <p className="font-semibold text-[var(--ocean-ink)]">
                      اسنپ‌شات‌های قفل‌شده قرارداد ({toPersianDigits(empContractRevisions.length)} نسخه)
                    </p>
                    {empContractRevisions.map((rev) => (
                      <div key={rev.id} className="p-2 rounded-lg bg-[var(--ocean-surface-muted)] flex items-center justify-between gap-2">
                        <span>نسخه {toPersianDigits(rev.revisionNumber)} — {rev.termsSnapshot.contractNumber}</span>
                        <span className="text-[var(--ocean-ink-muted)] tabular-nums">{rev.frozenAt}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </OceanPanel>

          <OceanPanel className="space-y-4">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] pb-2.5 border-b border-[var(--ocean-border-subtle)] flex items-center gap-2">
              <Clock className="w-4 h-4 text-teal-600" />
              برنامه کاری، سوابق حضور و تایم‌شیت
            </h3>
            <div className="space-y-2">
              <p className="text-[12px] font-semibold text-[var(--ocean-ink-secondary)]">
                برنامه‌های کاری تخصیص‌یافته ({toPersianDigits(empSchedules.length)})
              </p>
              {empSchedules.map((asgn) => {
                const sch = workSchedules.find((s) => s.id === asgn.scheduleId);
                return (
                  <div
                    key={asgn.id}
                    className="rounded-xl bg-[var(--ocean-surface-muted)] px-3 py-2 text-[12px] flex items-center justify-between"
                  >
                    <span className="font-semibold text-[var(--ocean-ink)]">{sch?.name ?? asgn.scheduleId}</span>
                    <span dir="ltr" className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                      {asgn.effectiveFrom} → {asgn.effectiveTo ?? 'فعال'}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2 pt-2">
              <p className="text-[12px] font-semibold text-[var(--ocean-ink-secondary)]">
                آخرین رکوردهای حضور ({toPersianDigits(empAttendance.length)})
              </p>
              {empAttendance.slice(0, 5).map((att) => (
                <div
                  key={att.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] px-3 py-2 text-[12px] flex items-center justify-between gap-2"
                >
                  <span dir="ltr" className="tabular-nums font-medium">
                    {att.date} ({att.checkInTime ?? '—'} تا {att.checkOutTime ?? '—'})
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[var(--ocean-ink-muted)] tabular-nums">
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

            <div className="space-y-2 pt-2">
              <p className="text-[12px] font-semibold text-[var(--ocean-ink-secondary)]">
                تایم‌شیت پروژه‌ها ({toPersianDigits(empTimesheets.length)})
              </p>
              {empTimesheets.slice(0, 4).map((ts) => (
                <div
                  key={ts.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] px-3 py-2 text-[12px] flex items-center justify-between gap-2"
                >
                  <span className="truncate font-medium text-[var(--ocean-ink)]">{ts.projectRef}</span>
                  <span className="tabular-nums text-[var(--ocean-ink-muted)] shrink-0">
                    {toPersianDigits(ts.durationMinutes)} دقیقه
                  </span>
                </div>
              ))}
            </div>
          </OceanPanel>
        </div>
      )}

      {/* Tab 3: Leave Balances & History */}
      {activeTab === 'leave' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {leaveTypes.map((lt) => {
              const eff = getEffectiveLeaveBalance(employee.id, lt.id, 2026);
              const ledger = v2.getLeaveLedgerSummary(employee.id, lt.id, 2026);
              return (
                <OceanPanel key={lt.id} className="space-y-2">
                  <p className="text-[13px] font-bold text-[var(--ocean-ink)]">{lt.name}</p>
                  <p className="text-[22px] font-bold text-[#2563EB] tabular-nums">
                    {toPersianDigits(ledger.availableDays)} روز مانده (دفترکل)
                  </p>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                    افتتاحیه+استحقاق: {toPersianDigits(ledger.openingDays + ledger.accruedDays)} · مصرف خالص:{' '}
                    {toPersianDigits(ledger.netConsumedDays)} · در انتظار: {toPersianDigits(eff.pendingDays)}
                  </p>
                </OceanPanel>
              );
            })}
          </div>

          <OceanPanel className="space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">سوابق درخواست‌های مرخصی</h3>
            {empLeaves.length === 0 ? (
              <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">درخواست مرخصی ثبت نشده است.</p>
            ) : (
              <div className="space-y-2">
                {empLeaves.map((lr) => {
                  const lt = leaveTypes.find((x) => x.id === lr.leaveTypeId);
                  return (
                    <div
                      key={lr.id}
                      className="rounded-xl border border-[var(--ocean-border-subtle)] p-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
                    >
                      <div>
                        <span className="font-semibold text-[var(--ocean-ink)]">{lt?.name}</span>{' '}
                        <span className="text-[var(--ocean-ink-muted)]">
                          ({lr.startDate} تا {lr.endDate} · {toPersianDigits(lr.requestedWorkingDays)} روز کاری)
                        </span>
                      </div>
                      <OceanStatusBadge
                        tone={lr.status === 'approved' ? 'success' : lr.status === 'rejected' ? 'danger' : 'info'}
                        label={LEAVE_STATUS_LABELS[lr.status]}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </OceanPanel>
        </div>
      )}

      {/* Tab 4: Performance, Goals, Skills & Trainings */}
      {activeTab === 'performance' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <OceanPanel className="space-y-4">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              ارزیابی‌های عملکرد ({toPersianDigits(empReviews.length)})
            </h3>
            {empReviews.length === 0 ? (
              <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">ارزیابی عملکرد ثبت نشده است.</p>
            ) : (
              empReviews.map((rev) => {
                const cycle = reviewCycles.find((c) => c.id === rev.cycleId);
                const auth = v2.getAuthoritativeScore(rev.id);
                return (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-[var(--ocean-border-subtle)] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-[var(--ocean-ink)]">
                        {cycle?.name ?? 'چرخه ارزیابی'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {auth.isFrozenSnapshot && <OceanStatusBadge tone="success" label="اسنپ‌شات قفل‌شده" />}
                        <OceanStatusBadge tone="info" label={REVIEW_STATUS_LABELS[rev.status]} />
                      </div>
                    </div>
                    <p className="text-[13px] font-bold text-[#2563EB] tabular-nums">
                      امتیاز معتبر: {auth.scorePercent !== null ? `${toPersianDigits(auth.scorePercent)}٪` : 'نامشخص'}
                    </p>
                    <p className="text-[12px] text-[var(--ocean-ink-secondary)]">{rev.managerSummary}</p>
                  </div>
                );
              })
            )}

            <div className="pt-2 border-t border-[var(--ocean-border-subtle)] space-y-2.5">
              <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">مهارت‌ها و آموزش‌ها</h4>
              <div className="flex flex-wrap gap-2">
                {empSkills.map((es) => {
                  const sk = skills.find((s) => s.id === es.skillId);
                  return (
                    <span
                      key={es.id}
                      className="px-2.5 py-1 rounded-xl bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 text-[11.5px] font-medium"
                    >
                      {sk?.name} · {PROFICIENCY_LABELS[es.level]}
                    </span>
                  );
                })}
              </div>
              {empTrainings.map((tr) => (
                <div
                  key={tr.id}
                  className="rounded-xl bg-[var(--ocean-surface-muted)] px-3 py-2 text-[12px] flex items-center justify-between"
                >
                  <span className="font-medium text-[var(--ocean-ink)]">{tr.title}</span>
                  <span className="text-[11px] text-[var(--ocean-ink-muted)]">{tr.providerLabel}</span>
                </div>
              ))}
            </div>
          </OceanPanel>

          <OceanPanel className="space-y-4">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <Target className="w-4 h-4 text-[#2563EB]" />
              اهداف فردی و توسعه ({toPersianDigits(empGoals.length)})
            </h3>
            <div className="space-y-2.5">
              {empGoals.map((g) => (
                <div
                  key={g.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[var(--ocean-ink)]">{g.title}</span>
                    <span className="text-[12px] font-bold text-[#2563EB] tabular-nums">
                      {toPersianDigits(g.progressPercent)}٪
                    </span>
                  </div>
                  {g.linkedWorkspaceGoalRef && (
                    <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                      متصل به هدف فضا: {g.linkedWorkspaceGoalRef}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-2.5">
              <p className="text-[12px] font-semibold text-[var(--ocean-ink)]">افزودن هدف جدید برای این کارمند</p>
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

      {/* Tab 5: Documents & Onboarding/Offboarding Checklists */}
      {activeTab === 'documents' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <OceanPanel className="space-y-4">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">
              اسناد پرسنلی (فقط متادیتا و مرجع DAM)
            </h3>
            <div className="space-y-2">
              {empDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] p-3 flex items-center justify-between gap-2 text-[12px]"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--ocean-ink)] truncate">{doc.title}</p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)] truncate" dir="ltr">
                      {doc.fileName} · {doc.damAssetRef}
                    </p>
                  </div>
                  <OceanStatusBadge tone="info" label={DOCUMENT_VISIBILITY_LABELS[doc.visibility]} />
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <OceanField label="عنوان سند">
                  <OceanInput
                    value={newDocTitle}
                    onChange={(e) => setNewDocTitle(e.target.value)}
                    placeholder="مثلاً گواهی دوره تخصصی"
                  />
                </OceanField>
                <OceanField label="نام فایل (بدون ذخیره باینری)">
                  <OceanInput
                    dir="ltr"
                    value={newDocFile}
                    onChange={(e) => setNewDocFile(e.target.value)}
                    placeholder="certificate-2026.pdf"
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
                ثبت مرجع سند
              </OceanButton>
            </div>
          </OceanPanel>

          <OceanPanel className="space-y-4">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-violet-600" />
              فرآیندهای آغاز و خاتمه همکاری ({toPersianDigits(empProcesses.length)})
            </h3>
            {empProcesses.length === 0 ? (
              <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">
                فرآیند آغاز یا خاتمه همکاری برای این کارمند ثبت نشده است.
              </p>
            ) : (
              empProcesses.map((proc) => (
                <div
                  key={proc.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-bold text-[var(--ocean-ink)]">{proc.title}</span>
                    <OceanStatusBadge
                      tone={proc.status === 'completed' ? 'success' : 'info'}
                      label={proc.kind === 'onboarding' ? 'آغاز همکاری' : 'خاتمه همکاری'}
                    />
                  </div>
                  <div className="space-y-1.5">
                    {proc.steps.map((step) => (
                      <div
                        key={step.id}
                        className="p-1.5 rounded-lg hover:bg-[var(--ocean-surface-muted)]"
                      >
                        <Checkbox
                          checked={step.status === 'completed'}
                          onChange={() => toggleProcessStep(proc.id, step.id)}
                          size="sm"
                          label={
                            <span
                              className={
                                step.status === 'completed'
                                  ? 'line-through text-[var(--ocean-ink-muted)] text-[12px]'
                                  : 'text-[var(--ocean-ink)] text-[12px]'
                              }
                            >
                              {step.title}
                            </span>
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </OceanPanel>
        </div>
      )}
    </div>
  );
};
