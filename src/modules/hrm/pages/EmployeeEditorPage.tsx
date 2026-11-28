import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Building2,
  CalendarDays,
  CheckCircle2,
  FileText,
  Save,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { Checkbox } from '../../../components/ui/Checkbox';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { useHrm } from '../useHrm';
import {
  generateNextEmployeeCode,
  isEmployeeCodeUniqueInWorkspace,
  validateManagerAssignment,
} from '../rules';
import {
  EMPLOYEE_STATUS_LABELS,
  EMPLOYMENT_TYPE_LABELS,
  WORK_MODE_LABELS,
  type EmployeeStatus,
  type EmploymentType,
  type WorkMode,
} from '../types';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Dedicated full-page multi-section Employee Create & Edit Workspace.
 * Replaces cramped modal dialogs with a structured, auditable HR form experience.
 */
export const EmployeeEditorPage: React.FC = () => {
  const { employeeId } = useParams<{ employeeId?: string }>();
  const navigate = useNavigate();
  const isEditMode = Boolean(employeeId);

  const {
    activeWorkspace,
    activeWorkspaceId,
    currentUser,
    employees,
    departments,
    positions,
    workSchedules,
    createEmployee,
    updateEmployee,
  } = useHrm();

  const existingEmployee = useMemo(
    () => (employeeId ? employees.find((e) => e.id === employeeId) ?? null : null),
    [employeeId, employees]
  );

  const activeDepartments = useMemo(
    () => departments.filter((d) => d.status === 'active'),
    [departments]
  );

  const [employeeCode, setEmployeeCode] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [workPhone, setWorkPhone] = useState('');
  const [locationLabel, setLocationLabel] = useState('تهران — دفتر مرکزی');
  const [workMode, setWorkMode] = useState<WorkMode>('hybrid');
  const [departmentId, setDepartmentId] = useState<string>('');
  const [positionId, setPositionId] = useState<string>('');
  const [managerEmployeeId, setManagerEmployeeId] = useState<string>('');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('full_time');
  const [status, setStatus] = useState<EmployeeStatus>('active');
  const [hireDate, setHireDate] = useState(todayIso());
  const [startDate, setStartDate] = useState(todayIso());
  const [probationEndDate, setProbationEndDate] = useState('');
  const [linkCurrentUser, setLinkCurrentUser] = useState(false);
  const [emergencyContactLabel, setEmergencyContactLabel] = useState('');
  const [bioNotes, setBioNotes] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [initialScheduleId, setInitialScheduleId] = useState('');
  const [createInitialContract, setCreateInitialContract] = useState(true);
  const [fictionalCompSummary, setFictionalCompSummary] = useState(
    'بسته نمونه نمایشی (صرفاً جهت مستندسازی — بدون محاسبه حقوق و مالیات)'
  );
  const [changeReason, setChangeReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (isEditMode && existingEmployee) {
      setEmployeeCode(existingEmployee.employeeCode);
      setFirstName(existingEmployee.firstName);
      setLastName(existingEmployee.lastName);
      setWorkEmail(existingEmployee.workEmail);
      setWorkPhone(existingEmployee.workPhone);
      setLocationLabel(existingEmployee.locationLabel);
      setWorkMode(existingEmployee.workMode);
      setDepartmentId(existingEmployee.departmentId ?? '');
      setPositionId(existingEmployee.positionId ?? '');
      setManagerEmployeeId(existingEmployee.managerEmployeeId ?? '');
      setEmploymentType(existingEmployee.employmentType);
      setStatus(existingEmployee.status);
      setHireDate(existingEmployee.hireDate);
      setStartDate(existingEmployee.startDate);
      setProbationEndDate(existingEmployee.probationEndDate ?? '');
      setLinkCurrentUser(existingEmployee.linkedUserId === currentUser.id);
      setEmergencyContactLabel(existingEmployee.emergencyContactLabel ?? '');
      setBioNotes(existingEmployee.bioNotes ?? '');
      setTagsText(existingEmployee.tags.join('، '));
    } else if (!isEditMode) {
      setEmployeeCode(generateNextEmployeeCode(employees, activeWorkspaceId));
      setDepartmentId(activeDepartments[0]?.id ?? '');
      setInitialScheduleId(workSchedules[0]?.id ?? '');
    }
  }, [
    isEditMode,
    existingEmployee,
    activeWorkspaceId,
    currentUser.id,
    activeDepartments,
    workSchedules,
    employees,
  ]);

  const filteredPositions = useMemo(() => {
    if (!departmentId) return positions;
    const matching = positions.filter((p) => p.departmentId === departmentId);
    return matching.length > 0 ? matching : positions;
  }, [positions, departmentId]);

  const selectableManagers = useMemo(
    () =>
      employees.filter(
        (e) =>
          e.id !== existingEmployee?.id &&
          e.status !== 'terminated' &&
          e.status !== 'archived'
      ),
    [employees, existingEmployee?.id]
  );

  // Real-time validations
  const codeIsUnique = useMemo(
    () =>
      !employeeCode.trim()
        ? true
        : isEmployeeCodeUniqueInWorkspace(
            employees,
            activeWorkspaceId,
            employeeCode,
            existingEmployee?.id
          ),
    [employees, activeWorkspaceId, employeeCode, existingEmployee?.id]
  );

  const managerValidation = useMemo(
    () =>
      validateManagerAssignment(
        employees,
        activeWorkspaceId,
        existingEmployee?.id ?? null,
        managerEmployeeId || null
      ),
    [employees, activeWorkspaceId, existingEmployee?.id, managerEmployeeId]
  );

  if (isEditMode && !existingEmployee) {
    return (
      <PageSurface className="space-y-4">
        <PageHeader
          title="پرونده کارمند یافت نشد"
          backTo="/hrm"
          backLabel="بازگشت به منابع انسانی"
        />
        <OceanPanel className="text-center py-10 space-y-3">
          <p className="text-[14px] font-semibold text-[var(--ocean-ink)]">
            کارمند درخواستی در فضای کاری «{activeWorkspace.name}» وجود ندارد.
          </p>
          <OceanButton onClick={() => navigate('/hrm')}>بازگشت به مرکز منابع انسانی</OceanButton>
        </OceanPanel>
      </PageSurface>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!firstName.trim() || !lastName.trim()) {
      setFormError('وارد کردن نام و نام خانوادگی کارمند الزامی است.');
      return;
    }
    if (!codeIsUnique) {
      setFormError('کد پرسنلی واردشده در این فضای کاری تکراری است.');
      return;
    }
    if (!managerValidation.ok) {
      setFormError(managerValidation.reason ?? 'ساختار گزارش‌دهی مدیر مستقیم نامعتبر است.');
      return;
    }

    const tags = tagsText
      .split(/[،,]/)
      .map((t) => t.trim())
      .filter(Boolean);

    if (isEditMode && existingEmployee) {
      const res = updateEmployee(
        existingEmployee.id,
        {
          employeeCode,
          firstName,
          lastName,
          workEmail,
          workPhone,
          locationLabel,
          workMode,
          departmentId: departmentId || null,
          positionId: positionId || null,
          managerEmployeeId: managerEmployeeId || null,
          employmentType,
          status,
          hireDate,
          startDate,
          probationEndDate: probationEndDate || null,
          linkedUserId: linkCurrentUser ? currentUser.id : null,
          emergencyContactLabel,
          bioNotes,
          tags,
        },
        changeReason.trim() || undefined
      );
      if (!res.ok) {
        setFormError(res.message);
        return;
      }
      navigate(`/hrm/employees/${existingEmployee.id}`);
      return;
    }

    const res = createEmployee({
      employeeCode,
      firstName,
      lastName,
      workEmail,
      workPhone,
      locationLabel,
      workMode,
      departmentId: departmentId || null,
      positionId: positionId || null,
      managerEmployeeId: managerEmployeeId || null,
      employmentType,
      status,
      hireDate,
      startDate,
      probationEndDate: probationEndDate || null,
      linkedUserId: linkCurrentUser ? currentUser.id : null,
      emergencyContactLabel,
      bioNotes,
      tags,
      initialScheduleId: initialScheduleId || null,
      createInitialContract,
      fictionalCompensationSummary: fictionalCompSummary,
    });

    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    navigate(res.id ? `/hrm/employees/${res.id}` : '/hrm');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={isEditMode ? `ویرایش پرونده ${existingEmployee?.fullName}` : 'ثبت پرونده کارمند جدید'}
        subtitle="فرم ساختاریافته چندبخشی مدیریت پرونده پرسنلی با بررسی یکتایی کد پرسنلی، جلوگیری از حلقه مدیریتی و ثبت خودکار تاریخچه شغلی."
        meta={`فضای کاری: ${activeWorkspace.name}`}
        backTo={isEditMode && existingEmployee ? `/hrm/employees/${existingEmployee.id}` : '/hrm'}
        backLabel={isEditMode ? 'بازگشت به پرونده کارمند' : 'بازگشت به مرکز منابع انسانی'}
        actions={
          <div className="flex items-center gap-2">
            <OceanButton
              variant="secondary"
              onClick={() =>
                navigate(isEditMode && existingEmployee ? `/hrm/employees/${existingEmployee.id}` : '/hrm')
              }
            >
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              icon={isEditMode ? <Save className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              onClick={handleSubmit}
            >
              {isEditMode ? 'ذخیره تغییرات پرونده' : 'ثبت نهایی کارمند'}
            </OceanButton>
          </div>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-5">
        {formError && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/90 dark:bg-rose-500/10 px-4 py-3 text-[13px] text-rose-700 dark:text-rose-200 flex items-center gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
          {/* Main 2-Column Structured Editor */}
          <div className="xl:col-span-2 space-y-5">
            {/* Section 1: Identity & Contact */}
            <OceanPanel className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--ocean-border-subtle)]">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-300 flex items-center justify-center">
                    <UserCheck className="w-4 h-4" />
                  </span>
                  <div>
                    <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">
                      ۱. هویت سازمانی و اطلاعات تماس نمایشی
                    </h2>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                      کد پرسنلی در سطح همین فضای کاری یکتا است. اطلاعات نمونه و غیرحساس ثبت کنید.
                    </p>
                  </div>
                </div>
                <OceanStatusBadge
                  tone={codeIsUnique ? 'success' : 'danger'}
                  label={codeIsUnique ? 'کد پرسنلی یکتا' : 'کد پرسنلی تکراری'}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <OceanField label="کد پرسنلی (یکتا در فضا)" required>
                  <OceanInput
                    value={employeeCode}
                    onChange={(e) => setEmployeeCode(e.target.value)}
                    placeholder="مثلاً EMP-105"
                    dir="ltr"
                  />
                </OceanField>
                <OceanField label="نام" required>
                  <OceanInput
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="مثلاً آرمان"
                  />
                </OceanField>
                <OceanField label="نام خانوادگی" required>
                  <OceanInput
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="مثلاً بهرامی"
                  />
                </OceanField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <OceanField label="ایمیل کاری (نمونه)">
                  <OceanInput
                    type="email"
                    dir="ltr"
                    value={workEmail}
                    onChange={(e) => setWorkEmail(e.target.value)}
                    placeholder="arman.bahrami@demo-org.ir"
                  />
                </OceanField>
                <OceanField label="شماره تماس کاری (نمونه)">
                  <OceanInput
                    dir="ltr"
                    value={workPhone}
                    onChange={(e) => setWorkPhone(e.target.value)}
                    placeholder="09120001122"
                  />
                </OceanField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <OceanField label="محل خدمت / شهر">
                  <OceanInput
                    value={locationLabel}
                    onChange={(e) => setLocationLabel(e.target.value)}
                    placeholder="تهران — دفتر مرکزی"
                  />
                </OceanField>
                <OceanField label="نحوه حضور کاری">
                  <OceanSelect value={workMode} onChange={(e) => setWorkMode(e.target.value as WorkMode)}>
                    {(Object.keys(WORK_MODE_LABELS) as WorkMode[]).map((k) => (
                      <option key={k} value={k}>
                        {WORK_MODE_LABELS[k]}
                      </option>
                    ))}
                  </OceanSelect>
                </OceanField>
              </div>
            </OceanPanel>

            {/* Section 2: Org Structure & Reporting Line */}
            <OceanPanel className="space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-[var(--ocean-border-subtle)]">
                <span className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-300 flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">
                    ۲. جایگاه سازمانی و زنجیره گزارش‌دهی
                  </h2>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                    تغییر واحد، سمت یا مدیر مستقیم به‌صورت خودکار در تاریخچه شغلی کارمند ثبت می‌شود.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <OceanField label="واحد سازمانی (دپارتمان)">
                  <OceanSelect value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
                    <option value="">— بدون واحد —</option>
                    {activeDepartments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name} ({dept.code})
                      </option>
                    ))}
                  </OceanSelect>
                </OceanField>
                <OceanField label="سمت شغلی">
                  <OceanSelect value={positionId} onChange={(e) => setPositionId(e.target.value)}>
                    <option value="">— انتخاب سمت —</option>
                    {filteredPositions.map((pos) => (
                      <option key={pos.id} value={pos.id}>
                        {pos.title} ({pos.gradeLevel})
                      </option>
                    ))}
                  </OceanSelect>
                </OceanField>
                <OceanField label="مدیر مستقیم">
                  <OceanSelect
                    value={managerEmployeeId}
                    onChange={(e) => setManagerEmployeeId(e.target.value)}
                  >
                    <option value="">— بدون مدیر مستقیم —</option>
                    {selectableManagers.map((mgr) => (
                      <option key={mgr.id} value={mgr.id}>
                        {mgr.fullName} ({mgr.employeeCode})
                      </option>
                    ))}
                  </OceanSelect>
                </OceanField>
              </div>

              {!managerValidation.ok && (
                <p className="text-[12px] text-rose-600 dark:text-rose-400 font-medium">
                  {managerValidation.reason}
                </p>
              )}
            </OceanPanel>

            {/* Section 3: Employment Lifecycle & Dates */}
            <OceanPanel className="space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-[var(--ocean-border-subtle)]">
                <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                  <CalendarDays className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">
                    ۳. وضعیت همکاری، تاریخ‌ها و یادداشت‌های پرونده
                  </h2>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                    چرخه حیات همکاری کارمند با ثبت تاریخ‌های کلیدی و برچسب‌های جستجو.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <OceanField label="نوع همکاری">
                  <OceanSelect
                    value={employmentType}
                    onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                  >
                    {(Object.keys(EMPLOYMENT_TYPE_LABELS) as EmploymentType[]).map((k) => (
                      <option key={k} value={k}>
                        {EMPLOYMENT_TYPE_LABELS[k]}
                      </option>
                    ))}
                  </OceanSelect>
                </OceanField>
                <OceanField label="وضعیت فعلی">
                  <OceanSelect
                    value={status}
                    onChange={(e) => setStatus(e.target.value as EmployeeStatus)}
                  >
                    {(Object.keys(EMPLOYEE_STATUS_LABELS) as EmployeeStatus[]).map((k) => (
                      <option key={k} value={k}>
                        {EMPLOYEE_STATUS_LABELS[k]}
                      </option>
                    ))}
                  </OceanSelect>
                </OceanField>
                <OceanField label="تاریخ استخدام">
                  <OceanInput
                    type="date"
                    dir="ltr"
                    value={hireDate}
                    onChange={(e) => setHireDate(e.target.value)}
                  />
                </OceanField>
                <OceanField label="تاریخ شروع به کار">
                  <OceanInput
                    type="date"
                    dir="ltr"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </OceanField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <OceanField label="پایان دوره آزمایشی (اختیاری)">
                  <OceanInput
                    type="date"
                    dir="ltr"
                    value={probationEndDate}
                    onChange={(e) => setProbationEndDate(e.target.value)}
                  />
                </OceanField>
                <OceanField label="برچسب‌ها (با ویرگول جدا کنید)">
                  <OceanInput
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="مثلاً تیم محصول، دورکار، کلیدی"
                  />
                </OceanField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <OceanField label="تماس اضطراری (صرفاً برچسب نمایشی)">
                  <OceanInput
                    value={emergencyContactLabel}
                    onChange={(e) => setEmergencyContactLabel(e.target.value)}
                    placeholder="مثلاً فرد مورد اعتماد نمایشی"
                  />
                </OceanField>
                {isEditMode && (
                  <OceanField label="دلیل تغییر (برای ثبت در تاریخچه شغلی)">
                    <OceanInput
                      value={changeReason}
                      onChange={(e) => setChangeReason(e.target.value)}
                      placeholder="مثلاً ارتقای فصلی یا جابه‌جایی تیمی"
                    />
                  </OceanField>
                )}
              </div>

              <OceanField label="یادداشت‌های پرونده (غیرپزشکی و غیرمحرمانه)">
                <OceanTextarea
                  rows={3}
                  value={bioNotes}
                  onChange={(e) => setBioNotes(e.target.value)}
                  placeholder="توضیحات کلی درباره حوزه مسئولیت و هماهنگی‌های تیمی..."
                />
              </OceanField>
            </OceanPanel>
          </div>

          {/* Side Column: Account Separation + Initial Contract & Schedule Setup */}
          <div className="space-y-5">
            <OceanPanel className="space-y-3.5">
              <div className="flex items-center gap-2 text-[var(--ocean-ink)]">
                <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
                <h3 className="text-[13.5px] font-bold">مرز هویت: کارمند ≠ حساب کاربری</h3>
              </div>
              <p className="text-[12px] text-[var(--ocean-ink-secondary)] leading-relaxed">
                ثبت پرونده کارمند به‌صورت خودکار هیچ حساب کاربری تدبیر، عضویت سازمانی یا نقش دسترسی ایجاد نمی‌کند. در صورت نیاز می‌توانید به‌طور صریح به حساب فعلی متصل کنید تا سلف‌سرویس کارمند فعال شود.
              </p>
              <div className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)]">
                <Checkbox
                  checked={linkCurrentUser}
                  onChange={setLinkCurrentUser}
                  size="sm"
                  label={
                    <span className="text-[12px] font-normal text-[var(--ocean-ink)] leading-relaxed">
                      اتصال صریح به حساب کاربری فعلی (<strong>{currentUser.fullName}</strong>) برای دسترسی به بخش «سلف‌سرویس کارمند»
                    </span>
                  }
                />
              </div>
            </OceanPanel>

            {!isEditMode && (
              <OceanPanel className="space-y-4">
                <div className="flex items-center gap-2 text-[var(--ocean-ink)]">
                  <Briefcase className="w-4 h-4 text-violet-600" />
                  <h3 className="text-[13.5px] font-bold">تنظیمات آغازین برنامه کاری و قرارداد</h3>
                </div>

                <OceanField label="برنامه کاری (شیفت) اولیه">
                  <OceanSelect
                    value={initialScheduleId}
                    onChange={(e) => setInitialScheduleId(e.target.value)}
                  >
                    <option value="">— فعلاً بدون برنامه کاری —</option>
                    {workSchedules.map((sch) => (
                      <option key={sch.id} value={sch.id}>
                        {sch.name} ({sch.shiftStartTime} تا {sch.shiftEndTime})
                      </option>
                    ))}
                  </OceanSelect>
                </OceanField>

                <div className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)]">
                  <Checkbox
                    checked={createInitialContract}
                    onChange={setCreateInitialContract}
                    size="sm"
                    label={
                      <span className="text-[12px] font-normal text-[var(--ocean-ink)] leading-relaxed">
                        ایجاد خودکار پیش‌نویس قرارداد همکاری نمایشی به همراه پرونده
                      </span>
                    }
                  />
                </div>

                {createInitialContract && (
                  <OceanField label="خلاصه جبران خدمات نمایشی (غیرمالیاتی)">
                    <OceanTextarea
                      rows={2}
                      value={fictionalCompSummary}
                      onChange={(e) => setFictionalCompSummary(e.target.value)}
                    />
                  </OceanField>
                )}

                <div className="rounded-xl bg-amber-50/90 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 p-3 text-[11.5px] text-amber-800 dark:text-amber-200 leading-relaxed flex items-start gap-2">
                  <FileText className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    این سامانه فاقد موتور محاسبه حقوق و دستمزد قانونی، بیمه و مالیات است و قراردادها صرفاً نمایشی هستند.
                  </span>
                </div>
              </OceanPanel>
            )}

            <OceanPanel className="space-y-2.5">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-[12.5px] font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                <span>ثبت پایدار در مخزن فضای کاری</span>
              </div>
              <p className="text-[11.5px] text-[var(--ocean-ink-muted)] leading-relaxed">
                تمامی تغییرات در مخزن محلی فضای کاری «{activeWorkspace.name}» ذخیره شده و تاریخچه شغلی آن بلافاصله در پرونده ۳۶۰ درجه کارمند قابل مشاهده خواهد بود.
              </p>
              <Link
                to="/hrm"
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#2563EB] hover:underline pt-1"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>مشاهده فهرست کامل کارکنان</span>
              </Link>
            </OceanPanel>
          </div>
        </div>
      </form>
    </div>
  );
};
