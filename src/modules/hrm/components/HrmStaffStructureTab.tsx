import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  Briefcase,
  Building2,
  Edit3,
  Eye,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import type { useHrm } from '../useHrm';
import {
  EMPLOYEE_STATUS_LABELS,
  EMPLOYMENT_TYPE_LABELS,
  WORK_MODE_LABELS,
  type EmployeeStatus,
  type EmploymentType,
} from '../types';

type HrmState = ReturnType<typeof useHrm>;

export const HrmStaffStructureTab: React.FC<{ hrm: HrmState }> = ({ hrm }) => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EmployeeStatus>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');

  // Inline Department Composer
  const [showDeptForm, setShowDeptForm] = useState(false);
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptParentId, setDeptParentId] = useState('');
  const [deptDesc, setDeptDesc] = useState('');

  // Inline Department Archive Reassignment Picker
  const [archivingDeptId, setArchivingDeptId] = useState<string | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState<string>('');

  // Inline Job Position Composer
  const [showPosForm, setShowPosForm] = useState(false);
  const [posTitle, setPosTitle] = useState('');
  const [posDeptId, setPosDeptId] = useState('');
  const [posGrade, setPosGrade] = useState('L3 - کارشناس');
  const [posEmpType, setPosEmpType] = useState<EmploymentType>('full_time');
  const [posSummary, setPosSummary] = useState('');

  const activeDepts = useMemo(
    () => hrm.departments.filter((d) => d.status === 'active'),
    [hrm.departments]
  );

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return hrm.employees.filter((emp) => {
      if (statusFilter !== 'all' && emp.status !== statusFilter) return false;
      if (deptFilter !== 'all' && emp.departmentId !== deptFilter) return false;
      if (!q) return true;
      return (
        emp.fullName.toLowerCase().includes(q) ||
        emp.employeeCode.toLowerCase().includes(q) ||
        emp.workEmail.toLowerCase().includes(q)
      );
    });
  }, [hrm.employees, searchQuery, statusFilter, deptFilter]);

  const handleCreateDept = (e: React.FormEvent) => {
    e.preventDefault();
    const res = hrm.createDepartment({
      code: deptCode,
      name: deptName,
      description: deptDesc,
      parentDepartmentId: deptParentId || null,
      headEmployeeId: null,
    });
    if (res.ok) {
      setDeptName('');
      setDeptCode('');
      setDeptParentId('');
      setDeptDesc('');
      setShowDeptForm(false);
    }
  };

  const handleCreatePos = (e: React.FormEvent) => {
    e.preventDefault();
    const res = hrm.createJobPosition({
      code: '',
      title: posTitle,
      departmentId: posDeptId || activeDepts[0]?.id || '',
      gradeLevel: posGrade,
      employmentTypeDefault: posEmpType,
      summary: posSummary,
      competencies: [],
    });
    if (res.ok) {
      setPosTitle('');
      setPosSummary('');
      setShowPosForm(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Employees Directory Panel */}
      <OceanPanel className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[var(--ocean-border-subtle)]">
          <div className="min-w-0">
            <h2 className="text-[15px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#2563EB] shrink-0" />
              <span>فهرست پرونده‌های پرسنلی ({toPersianDigits(filteredEmployees.length)})</span>
            </h2>
            <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
              برای ثبت یا ویرایش کامل اطلاعات هر کارمند از صفحات اختصاصی چندبخشی استفاده کنید.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-[var(--ocean-ink-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <OceanInput
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجوی نام، کد یا ایمیل..."
                className="pr-8"
              />
            </div>
            <OceanSelect
              fullWidth={false}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | EmployeeStatus)}
              aria-label="فیلتر وضعیت همکاری"
              className="min-w-[140px]"
            >
              <option value="all">همه وضعیت‌ها</option>
              {(Object.keys(EMPLOYEE_STATUS_LABELS) as EmployeeStatus[]).map((st) => (
                <option key={st} value={st}>
                  {EMPLOYEE_STATUS_LABELS[st]}
                </option>
              ))}
            </OceanSelect>
            <OceanSelect
              fullWidth={false}
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              aria-label="فیلتر واحد سازمانی"
              className="min-w-[155px]"
            >
              <option value="all">همه واحدها</option>
              {hrm.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </OceanSelect>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--ocean-border-subtle)] text-[var(--ocean-ink-muted)] text-[11.5px]">
                <th className="py-2.5 px-3 font-semibold">کارمند و کد پرسنلی</th>
                <th className="py-2.5 px-3 font-semibold">واحد و سمت</th>
                <th className="py-2.5 px-3 font-semibold">مدیر مستقیم</th>
                <th className="py-2.5 px-3 font-semibold">نوع و شیوه کار</th>
                <th className="py-2.5 px-3 font-semibold">وضعیت</th>
                <th className="py-2.5 px-3 font-semibold text-left">اقدامات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
              {filteredEmployees.map((emp) => {
                const dept = hrm.departments.find((d) => d.id === emp.departmentId);
                const pos = hrm.positions.find((p) => p.id === emp.positionId);
                const mgr = hrm.employees.find((e) => e.id === emp.managerEmployeeId);
                const tone =
                  emp.status === 'active'
                    ? 'success'
                    : emp.status === 'preboarding' || emp.status === 'on_leave'
                      ? 'info'
                      : emp.status === 'suspended'
                        ? 'warning'
                        : 'neutral';
                return (
                  <tr key={emp.id} className="hover:bg-[var(--ocean-surface-muted)]/60 transition-colors">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-xl bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 font-bold text-[12px] flex items-center justify-center shrink-0">
                          {emp.firstName.slice(0, 1)}
                        </span>
                        <div className="min-w-0">
                          <Link
                            to={`/hrm/employees/${emp.id}`}
                            className="font-bold text-[var(--ocean-ink)] hover:text-[#2563EB] transition-colors block truncate"
                          >
                            {emp.fullName}
                          </Link>
                          <div className="flex items-center gap-2 text-[11px] text-[var(--ocean-ink-muted)]">
                            <span dir="ltr" className="font-mono">
                              {emp.employeeCode}
                            </span>
                            {emp.linkedUserId && (
                              <span className="text-teal-600 dark:text-teal-400 font-medium">
                                · متصل به حساب تدبیر
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-[var(--ocean-ink)]">{pos?.title ?? '—'}</p>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)]">{dept?.name ?? 'بدون واحد'}</p>
                    </td>
                    <td className="py-3 px-3 text-[var(--ocean-ink-secondary)]">
                      {mgr ? (
                        <Link to={`/hrm/employees/${mgr.id}`} className="hover:text-[#2563EB] hover:underline">
                          {mgr.fullName}
                        </Link>
                      ) : (
                        'مدیریت عالی'
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <p className="text-[var(--ocean-ink)]">{EMPLOYMENT_TYPE_LABELS[emp.employmentType]}</p>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)]">{WORK_MODE_LABELS[emp.workMode]}</p>
                    </td>
                    <td className="py-3 px-3">
                      <OceanStatusBadge tone={tone} label={EMPLOYEE_STATUS_LABELS[emp.status]} />
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <OceanButton
                          size="sm"
                          variant="ghost"
                          icon={<Eye className="w-3.5 h-3.5" />}
                          onClick={() => navigate(`/hrm/employees/${emp.id}`)}
                        >
                          پرونده ۳۶۰°
                        </OceanButton>
                        <OceanButton
                          size="sm"
                          variant="secondary"
                          icon={<Edit3 className="w-3.5 h-3.5" />}
                          onClick={() => navigate(`/hrm/employees/${emp.id}/edit`)}
                        >
                          ویرایش
                        </OceanButton>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredEmployees.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[var(--ocean-ink-muted)]">
                    هیچ پرونده کارمندی با این فیلتر یافت نشد.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </OceanPanel>

      {/* Org Structure: Departments Tree + Job Positions */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <OceanPanel className="space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--ocean-border-subtle)]">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#2563EB]" />
              ساختار واحدهای سازمانی ({toPersianDigits(hrm.departments.length)})
            </h3>
            <OceanButton
              size="sm"
              variant="secondary"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setShowDeptForm((v) => !v)}
            >
              {showDeptForm ? 'بستن فرم' : 'واحد جدید'}
            </OceanButton>
          </div>

          {showDeptForm && (
            <form
              onSubmit={handleCreateDept}
              className="rounded-2xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] p-3.5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <OceanField label="نام واحد سازمانی" required>
                  <OceanInput
                    value={deptName}
                    onChange={(e) => setDeptName(e.target.value)}
                    placeholder="مثلاً پشتیبانی مشتریان"
                  />
                </OceanField>
                <OceanField label="کد واحد">
                  <OceanInput
                    dir="ltr"
                    value={deptCode}
                    onChange={(e) => setDeptCode(e.target.value)}
                    placeholder="DEP-40"
                  />
                </OceanField>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <OceanField label="واحد والد (جلوگیری از حلقه)">
                  <OceanSelect value={deptParentId} onChange={(e) => setDeptParentId(e.target.value)}>
                    <option value="">— واحد سطح بالا —</option>
                    {activeDepts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </OceanSelect>
                </OceanField>
                <OceanField label="شرح کوتاه">
                  <OceanInput
                    value={deptDesc}
                    onChange={(e) => setDeptDesc(e.target.value)}
                    placeholder="حوزه مسئولیت واحد..."
                  />
                </OceanField>
              </div>
              <div className="flex justify-end">
                <OceanButton type="submit" size="sm" variant="primary">
                  ذخیره واحد سازمانی
                </OceanButton>
              </div>
            </form>
          )}

          <div className="space-y-2.5">
            {hrm.departments.map((dept) => {
              const parent = hrm.departments.find((d) => d.id === dept.parentDepartmentId);
              const activeMemberCount = hrm.employees.filter(
                (e) =>
                  e.departmentId === dept.id && e.status !== 'terminated' && e.status !== 'archived'
              ).length;
              const isArchivingThis = archivingDeptId === dept.id;

              return (
                <div
                  key={dept.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[13px] font-bold text-[var(--ocean-ink)]">{dept.name}</span>
                        <span dir="ltr" className="text-[11px] font-mono text-[var(--ocean-ink-muted)]">
                          {dept.code}
                        </span>
                        <OceanStatusBadge
                          tone={dept.status === 'active' ? 'success' : 'neutral'}
                          label={dept.status === 'active' ? 'فعال' : 'بایگانی‌شده'}
                        />
                      </div>
                      <p className="text-[11.5px] text-[var(--ocean-ink-muted)] mt-0.5">
                        {parent ? `زیرمجموعه: ${parent.name} · ` : 'واحد ریشه · '}
                        {toPersianDigits(activeMemberCount)} کارمند فعال
                      </p>
                    </div>
                    {dept.status === 'active' && (
                      <OceanButton
                        size="sm"
                        variant="ghost"
                        icon={<Archive className="w-3.5 h-3.5" />}
                        onClick={() => {
                          setArchivingDeptId(isArchivingThis ? null : dept.id);
                          setReassignTargetId('');
                        }}
                      >
                        بایگانی
                      </OceanButton>
                    )}
                  </div>

                  {isArchivingThis && (
                    <div className="rounded-xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 p-3 space-y-2.5">
                      <p className="text-[11.5px] text-amber-800 dark:text-amber-200">
                        {activeMemberCount > 0
                          ? 'این واحد دارای کارمند یا زیرواحد فعال است. برای بایگانی، واحد جایگزین را مشخص کنید:'
                          : 'این واحد بدون کارمند فعال است و می‌تواند مستقیم بایگانی شود.'}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <OceanSelect
                          value={reassignTargetId}
                          onChange={(e) => setReassignTargetId(e.target.value)}
                          aria-label="واحد جایگزین برای بایگانی"
                        >
                          <option value="">— بدون انتقال (فقط برای واحد خالی) —</option>
                          {activeDepts
                            .filter((other) => other.id !== dept.id)
                            .map((other) => (
                              <option key={other.id} value={other.id}>
                                انتقال به {other.name}
                              </option>
                            ))}
                        </OceanSelect>
                        <OceanButton
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            const res = hrm.archiveDepartment(dept.id, reassignTargetId || null);
                            if (res.ok) setArchivingDeptId(null);
                          }}
                        >
                          تأیید بایگانی
                        </OceanButton>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </OceanPanel>

        <OceanPanel className="space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--ocean-border-subtle)]">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-violet-600" />
              فهرست سمت‌های شغلی ({toPersianDigits(hrm.positions.length)})
            </h3>
            <OceanButton
              size="sm"
              variant="secondary"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setShowPosForm((v) => !v)}
            >
              {showPosForm ? 'بستن فرم' : 'سمت جدید'}
            </OceanButton>
          </div>

          {showPosForm && (
            <form
              onSubmit={handleCreatePos}
              className="rounded-2xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] p-3.5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <OceanField label="عنوان سمت شغلی" required>
                  <OceanInput
                    value={posTitle}
                    onChange={(e) => setPosTitle(e.target.value)}
                    placeholder="مثلاً کارشناس تحلیل داده"
                  />
                </OceanField>
                <OceanField label="واحد سازمانی">
                  <OceanSelect value={posDeptId} onChange={(e) => setPosDeptId(e.target.value)}>
                    {activeDepts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </OceanSelect>
                </OceanField>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <OceanField label="رده شغلی">
                  <OceanInput value={posGrade} onChange={(e) => setPosGrade(e.target.value)} />
                </OceanField>
                <OceanField label="نوع همکاری پیش‌فرض">
                  <OceanSelect
                    value={posEmpType}
                    onChange={(e) => setPosEmpType(e.target.value as EmploymentType)}
                  >
                    {(Object.keys(EMPLOYMENT_TYPE_LABELS) as EmploymentType[]).map((k) => (
                      <option key={k} value={k}>
                        {EMPLOYMENT_TYPE_LABELS[k]}
                      </option>
                    ))}
                  </OceanSelect>
                </OceanField>
              </div>
              <OceanField label="شرح نقش">
                <OceanInput
                  value={posSummary}
                  onChange={(e) => setPosSummary(e.target.value)}
                  placeholder="مسئولیت‌های کلیدی این سمت..."
                />
              </OceanField>
              <div className="flex justify-end">
                <OceanButton type="submit" size="sm" variant="primary">
                  ذخیره سمت شغلی
                </OceanButton>
              </div>
            </form>
          )}

          <div className="space-y-2.5">
            {hrm.positions.map((pos) => {
              const dept = hrm.departments.find((d) => d.id === pos.departmentId);
              const assignedCount = hrm.employees.filter(
                (e) => e.positionId === pos.id && e.status === 'active'
              ).length;
              return (
                <div
                  key={pos.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-bold text-[var(--ocean-ink)]">{pos.title}</span>
                    <span className="text-[11px] font-semibold text-violet-600 dark:text-violet-300 bg-violet-50 dark:bg-violet-500/15 px-2 py-0.5 rounded-lg">
                      {pos.gradeLevel}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                    {dept?.name ?? '—'} · {EMPLOYMENT_TYPE_LABELS[pos.employmentTypeDefault]} ·{' '}
                    {toPersianDigits(assignedCount)} شاغل فعال
                  </p>
                  {pos.summary && (
                    <p className="text-[12px] text-[var(--ocean-ink-secondary)]">{pos.summary}</p>
                  )}
                </div>
              );
            })}
          </div>
        </OceanPanel>
      </div>
    </div>
  );
};
