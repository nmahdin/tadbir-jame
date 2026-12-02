import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  GitBranch,
  Layers,
  ShieldCheck,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
} from '../../../../shared/ocean-ui/OceanPrimitives';
import { OceanFilterBar } from '../../../../shared/ocean-ui/OceanFilterBar';
import { toPersianDigits } from '../../../../core/logic/platformRules';
import { EMPLOYEE_STATUS_LABELS, EMPLOYMENT_TYPE_LABELS } from '../../types';
import { HrmStaffStructureTab } from '../../components/HrmStaffStructureTab';
import { HrmJalaliDatePicker } from '../../components/HrmJalaliDatePicker';
import {
  OFFER_STATUS_LABELS,
  POSITION_ASSIGNMENT_TYPE_LABELS,
  type PositionAssignmentType,
} from '../types';
import { detectOverdueOnboardingSteps } from '../engine';
import type { UseHrmV2Return } from '../useHrmV2';

/* ==================== Group A: HR Executive Overview ==================== */

export const HrmOverviewSection: React.FC<{ v2: UseHrmV2Return }> = ({ v2 }) => {
  const navigate = useNavigate();
  const r = v2.reports;
  const today = new Date().toISOString().slice(0, 10);

  const overdueSteps = useMemo(() => {
    return v2.hrm.onboardingProcesses.flatMap((proc) =>
      detectOverdueOnboardingSteps(proc, today).map((s) => ({
        ...s,
        processTitle: proc.title,
      }))
    );
  }, [v2.hrm.onboardingProcesses, today]);

  const pendingLeaves = v2.hrm.leaveRequests.filter((l) => l.status === 'submitted');
  const pendingCorrections = v2.attendanceCorrections.filter((c) => c.status === 'pending');

  return (
    <div className="space-y-4">
      {/* Executive KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <OceanPanel className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">کارکنان فعال فضا</span>
            <Users className="w-4 h-4 text-[#2563EB]" />
          </div>
          <p className="text-[22px] font-bold text-[var(--ocean-ink)] tabular-nums mt-1">
            {toPersianDigits(r.activeHeadcount)} نفر
          </p>
          <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-1">
            پیش از شروع: {toPersianDigits(r.preboardingHeadcount)} · خاتمه‌یافته:{' '}
            {toPersianDigits(r.terminatedCount)} · نامزدها: {toPersianDigits(r.candidatesCount)}
          </p>
        </OceanPanel>

        <OceanPanel className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">جذب و پیشنهادهای همکاری</span>
            <UserPlus className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-[22px] font-bold text-teal-600 dark:text-teal-400 tabular-nums mt-1">
            {toPersianDigits(r.openVacanciesCount)} فرصت باز
          </p>
          <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-1">
            پیشنهاد صادرشده: {toPersianDigits(r.offersSummary.issued)} · پذیرفته‌شده:{' '}
            {toPersianDigits(r.offersSummary.accepted)}
          </p>
        </OceanPanel>

        <OceanPanel className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">انطباق حضور و مرخصی</span>
            <CalendarClock className="w-4 h-4 text-violet-600" />
          </div>
          <p className="text-[22px] font-bold text-violet-600 dark:text-violet-400 tabular-nums mt-1">
            {r.attendanceComplianceRatePercent !== null
              ? `${toPersianDigits(r.attendanceComplianceRatePercent)}٪`
              : 'بدون داده'}
          </p>
          <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-1">
            مرخصی تأییدشده: {toPersianDigits(r.approvedLeaveDaysTotal)} روز · اصلاح تردد باز:{' '}
            {toPersianDigits(pendingCorrections.length)}
          </p>
        </OceanPanel>

        <OceanPanel className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">عملکرد نهایی و پوشش مهارت</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-[22px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
            {r.finalizedReviewAvgScorePercent !== null
              ? `${toPersianDigits(r.finalizedReviewAvgScorePercent)}٪`
              : 'بدون نهایی'}
          </p>
          <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-1">
            پوشش مهارت تأییدشده:{' '}
            {r.verifiedSkillCoveragePercent !== null
              ? `${toPersianDigits(r.verifiedSkillCoveragePercent)}٪`
              : '—'}{' '}
            · قرارداد نزدیک انقضا: {toPersianDigits(v2.contractExpiryAlerts.length)}
          </p>
        </OceanPanel>
      </div>

      {/* Quick Navigation Specialist Matrix */}
      <OceanPanel className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)]">
              دسترسی سریع به بخش‌های منابع انسانی
            </h3>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
              جابه‌جایی سریع میان پرونده کارکنان، جذب و استخدام، حضور و غیاب، مرخصی، عملکرد و گزارش‌ها
            </p>
          </div>
          <OceanStatusBadge
            tone="info"
            label={`نقش فعال: ${v2.activePermission.labelFa}`}
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            { label: 'کارکنان و پرونده‌ها', to: '/hrm/employees', count: v2.hrm.employees.length },
            { label: 'ساختار و سمت‌ها', to: '/hrm/organization', count: v2.hrm.departments.length },
            { label: 'جذب و پیشنهادها', to: '/hrm/recruitment', count: v2.offers.length },
            { label: 'آغاز و خاتمه همکاری', to: '/hrm/lifecycle', count: v2.hrm.onboardingProcesses.length },
            { label: 'قراردادها و اسنپ‌شات', to: '/hrm/contracts', count: v2.hrm.contracts.length },
            { label: 'حضور، شیفت و تایم‌شیت', to: '/hrm/attendance', count: v2.shiftDefinitions.length },
            { label: 'دفترکل مرخصی', to: '/hrm/leave', count: v2.leaveBalanceEntries.length },
            { label: 'عملکرد و اسنپ‌شات', to: '/hrm/performance', count: v2.hrm.performanceReviews.length },
            { label: 'آموزش و شکاف مهارت', to: '/hrm/training', count: v2.skillGaps.length },
            { label: 'سلف‌سرویس کارمند', to: '/hrm/self-service', count: v2.hrm.hrRequests.length },
            { label: 'گزارش‌های ۱۸گانه HR', to: '/hrm/reports', count: 18 },
            { label: 'تنظیمات و ممیزی HR', to: '/hrm/admin', count: v2.auditEventsV2.length },
          ].map((item) => (
            <button
              key={item.to}
              type="button"
              onClick={() => navigate(item.to)}
              className="text-right p-3 rounded-xl border border-[var(--ocean-border)] bg-[var(--ocean-surface)] hover:border-[#2563EB]/60 hover:bg-blue-50/40 dark:hover:bg-blue-500/10 transition-colors"
            >
              <p className="text-[12px] font-semibold text-[var(--ocean-ink)] truncate">{item.label}</p>
              <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums mt-1">
                {toPersianDigits(item.count)} مورد
              </p>
            </button>
          ))}
        </div>
      </OceanPanel>

      {/* Operational Alerts & Pending Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <OceanPanel className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              هشدارهای عملیاتی (انقضا و تأخیر)
            </h4>
            <OceanStatusBadge
              tone={v2.contractExpiryAlerts.length + overdueSteps.length > 0 ? 'warning' : 'success'}
              label={`${toPersianDigits(v2.contractExpiryAlerts.length + overdueSteps.length)} هشدار`}
            />
          </div>
          {v2.contractExpiryAlerts.length === 0 && overdueSteps.length === 0 ? (
            <p className="text-[12px] text-[var(--ocean-ink-muted)] py-3">
              هشدار سررسید قرارداد یا مرحله معوق آغاز همکاری ثبت نشده است.
            </p>
          ) : (
            <div className="space-y-2">
              {v2.contractExpiryAlerts.slice(0, 3).map((a) => (
                <div
                  key={a.contractId}
                  className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20 text-[12px]"
                >
                  <p className="font-semibold text-[var(--ocean-ink)]">قرارداد {a.contractCode}</p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5 tabular-nums">
                    پایان: {a.endDate} ({toPersianDigits(a.daysRemaining)} روز مانده — بازه {a.bucket})
                  </p>
                </div>
              ))}
              {overdueSteps.slice(0, 3).map((s) => (
                <div
                  key={s.stepId}
                  className="p-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/70 dark:border-rose-500/20 text-[12px]"
                >
                  <p className="font-semibold text-[var(--ocean-ink)]">گام معوق: {s.title}</p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
                    {s.processTitle} · سررسید: {s.dueDate}
                  </p>
                </div>
              ))}
            </div>
          )}
        </OceanPanel>

        <OceanPanel className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <FileCheck2 className="w-4 h-4 text-[#2563EB]" />
              صف تأییدهای باز منابع انسانی
            </h4>
            <OceanStatusBadge
              tone="info"
              label={`${toPersianDigits(pendingLeaves.length + pendingCorrections.length)} مورد`}
            />
          </div>
          <div className="space-y-2 text-[12px]">
            {pendingLeaves.slice(0, 3).map((lr) => {
              const emp = v2.hrm.employees.find((e) => e.id === lr.employeeId);
              return (
                <div
                  key={lr.id}
                  className="p-2.5 rounded-xl border border-[var(--ocean-border)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--ocean-ink)] truncate">
                      مرخصی {emp?.fullName ?? lr.employeeId}
                    </p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                      {lr.startDate} تا {lr.endDate} ({toPersianDigits(lr.requestedWorkingDays)} روز کاری)
                    </p>
                  </div>
                  <OceanButton size="sm" variant="secondary" onClick={() => navigate('/hrm/leave')}>
                    بررسی
                  </OceanButton>
                </div>
              );
            })}
            {pendingCorrections.slice(0, 2).map((corr) => {
              const emp = v2.hrm.employees.find((e) => e.id === corr.employeeId);
              return (
                <div
                  key={corr.id}
                  className="p-2.5 rounded-xl border border-[var(--ocean-border)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--ocean-ink)] truncate">
                      اصلاح تردد {emp?.fullName ?? corr.employeeId}
                    </p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                      {corr.workDate} · {corr.requestedCheckIn} تا {corr.requestedCheckOut}
                    </p>
                  </div>
                  <OceanButton size="sm" variant="secondary" onClick={() => navigate('/hrm/attendance')}>
                    بررسی
                  </OceanButton>
                </div>
              );
            })}
            {pendingLeaves.length === 0 && pendingCorrections.length === 0 && (
              <p className="text-[12px] text-[var(--ocean-ink-muted)] py-3">
                تمامی درخواست‌های مرخصی و اصلاح تردد تعیین تکلیف شده‌اند.
              </p>
            )}
          </div>
        </OceanPanel>

        <OceanPanel className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              آخرین رویدادهای ممیزی HRM 2.0
            </h4>
            <OceanButton size="sm" variant="ghost" onClick={() => navigate('/hrm/admin')}>
              مشاهده همه
            </OceanButton>
          </div>
          <div className="space-y-2 text-[12px]">
            {v2.auditEventsV2.slice(0, 4).map((ev) => (
              <div key={ev.id} className="p-2.5 rounded-xl border border-[var(--ocean-border)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--ocean-ink)]">{ev.action}</span>
                  <span className="text-[10.5px] text-[var(--ocean-ink-muted)] tabular-nums">
                    {ev.createdAt}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
                  {ev.afterSummary ?? ev.entityType} · توسط {ev.actorName}
                </p>
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>

      {/* Active Offers Snapshot */}
      {v2.offers.length > 0 && (
        <OceanPanel className="p-4">
          <div className="flex items-center justify-between mb-2.5">
            <h4 className="text-[13px] font-bold text-[var(--tadbir-text-primary)]">
              وضعیت پیشنهادهای همکاری فعال
            </h4>
            <OceanButton size="sm" variant="secondary" onClick={() => navigate('/hrm/recruitment')}>
              مدیریت جذب و استخدام
            </OceanButton>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {v2.offers.map((o) => {
              const cand = v2.hrm.candidates.find((c) => c.id === o.candidateId);
              return (
                <div
                  key={o.id}
                  className="p-3 rounded-xl border border-[var(--ocean-border)] flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-[12.5px] font-semibold text-[var(--ocean-ink)]">
                      {o.offerCode} — {cand?.fullName ?? o.candidateId}
                    </p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
                      شروع پیشنهادی: {o.proposedStartDate} · اعتبار تا: {o.expiresAt}
                    </p>
                  </div>
                  <OceanStatusBadge
                    tone={o.status === 'accepted' ? 'success' : o.status === 'issued' ? 'info' : 'neutral'}
                    label={OFFER_STATUS_LABELS[o.status]}
                  />
                </div>
              );
            })}
          </div>
        </OceanPanel>
      )}
    </div>
  );
};

/* ==================== Group B: Employees, Duplicate Detector & Safe Batch Import ==================== */

export const HrmEmployeesSection: React.FC<{ v2: UseHrmV2Return }> = ({ v2 }) => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [employmentTypeFilter, setEmploymentTypeFilter] = useState<string>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [rehireTargetId, setRehireTargetId] = useState<string | null>(null);
  const [rehireDate, setRehireDate] = useState(new Date().toISOString().slice(0, 10));
  const [rehireReason, setRehireReason] = useState('');
  const [dupCheckName, setDupCheckName] = useState('');
  const [dupCheckCode, setDupCheckCode] = useState('');
  const [importText, setImportText] = useState(
    'employeeCode,firstName,lastName,workEmail,workPhone,locationLabel\nEMP-401,پریسا,شایسته,parisa.shayesteh@tadbir.ir,۰۹۱۲۳۰۰۴۴۵۵,تهران — دفتر مرکزی'
  );
  const [importReport, setImportReport] = useState<{
    importedCount: number;
    rejectedCount: number;
    reasons: string[];
  } | null>(null);

  const duplicates = useMemo(() => {
    if (!dupCheckName.trim() && !dupCheckCode.trim()) return [];
    return v2.detectDuplicates({ fullName: dupCheckName, employeeCode: dupCheckCode });
  }, [dupCheckName, dupCheckCode, v2]);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return v2.hrm.employees.filter((e) => {
      if (statusFilter === 'former') {
        if (e.status !== 'terminated' && e.status !== 'archived') return false;
      } else if (statusFilter !== 'all' && e.status !== statusFilter) {
        return false;
      }
      if (employmentTypeFilter !== 'all' && e.employmentType !== employmentTypeFilter) {
        return false;
      }
      if (departmentFilter !== 'all' && e.departmentId !== departmentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        e.fullName.toLowerCase().includes(q) ||
        e.employeeCode.toLowerCase().includes(q) ||
        (e.workEmail ?? '').toLowerCase().includes(q)
      );
    });
  }, [v2.hrm.employees, searchQuery, statusFilter, employmentTypeFilter, departmentFilter]);

  const activeEmployeeFilters =
    (statusFilter !== 'all' ? 1 : 0) +
    (employmentTypeFilter !== 'all' ? 1 : 0) +
    (departmentFilter !== 'all' ? 1 : 0);

  const handleImport = () => {
    const res = v2.importFictionalEmployees(importText);
    setImportReport({
      importedCount: res.importedCount,
      rejectedCount: res.rejectedRows.length,
      reasons: res.rejectedRows.map((r) => `سطر ${r.line}: ${r.reason}`),
    });
  };

  const handleConfirmRehire = (empId: string) => {
    const emp = v2.hrm.employees.find((e) => e.id === empId);
    if (!emp) return;
    const res = v2.rehireEmployee({
      employeeId: empId,
      rehireDate,
      employmentType: emp.employmentType,
      departmentId: emp.departmentId,
      positionId: emp.positionId,
      reason: rehireReason || 'آغاز دوره همکاری جدید با حفظ سوابق قبلی',
    });
    if (res.ok) {
      setRehireTargetId(null);
      setRehireReason('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Unified Search + Expandable Filter Bar for Employee Directory */}
      <OceanFilterBar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="جستجو بر اساس نام، کد پرسنلی یا ایمیل کاری..."
        activeFilterCount={activeEmployeeFilters}
        onResetFilters={() => {
          setStatusFilter('all');
          setEmploymentTypeFilter('all');
          setDepartmentFilter('all');
        }}
        filterColumns={3}
        extraActions={
          <OceanStatusBadge
            tone={v2.activePermission.canViewConfidentialHrData ? 'success' : 'warning'}
            label={
              v2.activePermission.canViewConfidentialHrData
                ? 'دسترسی کامل پرونده‌ها'
                : 'نمای دایرکتوری عمومی'
            }
          />
        }
      >
        <OceanField label="وضعیت همکاری">
          <OceanSelect
            value={statusFilter}
            onValueChange={setStatusFilter}
            options={[
              { value: 'all', label: `همه پرونده‌ها (${toPersianDigits(v2.hrm.employees.length)})` },
              { value: 'active', label: 'کارکنان فعال' },
              { value: 'preboarding', label: 'پیش از آغاز همکاری' },
              { value: 'on_leave', label: 'در مرخصی بلندمدت' },
              { value: 'former', label: 'کارکنان پیشین / خاتمه‌یافته' },
            ]}
          />
        </OceanField>
        <OceanField label="نوع همکاری">
          <OceanSelect
            value={employmentTypeFilter}
            onValueChange={setEmploymentTypeFilter}
            options={[
              { value: 'all', label: 'همه انواع همکاری' },
              { value: 'full_time', label: EMPLOYMENT_TYPE_LABELS.full_time },
              { value: 'part_time', label: EMPLOYMENT_TYPE_LABELS.part_time },
              { value: 'contractor', label: EMPLOYMENT_TYPE_LABELS.contractor },
              { value: 'intern', label: EMPLOYMENT_TYPE_LABELS.intern },
            ]}
          />
        </OceanField>
        <OceanField label="واحد سازمانی">
          <OceanSelect
            value={departmentFilter}
            onValueChange={setDepartmentFilter}
            options={[
              { value: 'all', label: 'همه واحدها' },
              ...v2.hrm.departments.map((d) => ({ value: d.id, label: d.name })),
            ]}
          />
        </OceanField>
      </OceanFilterBar>

      {/* Status Directory Strip & Engagements Overview */}
      <OceanPanel className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)]">
              دایرکتوری کارکنان و دوره‌های همکاری
            </h3>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
              تفکیک کارکنان فعال، پیش از شروع، مرخصی و کارکنان پیشین با امکان استخدام مجدد بدون حذف سوابق
            </p>
          </div>
          <span className="text-[12px] text-[var(--tadbir-text-muted)] tabular-nums">
            {toPersianDigits(filteredEmployees.length)} پرونده
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {filteredEmployees.map((emp) => {
            const empEngs = v2.engagements.filter((eg) => eg.employeeId === emp.id);
            const isFormer = emp.status === 'terminated' || emp.status === 'archived';
            return (
              <div
                key={emp.id}
                className="p-3 rounded-xl border border-[var(--ocean-border)] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => navigate(`/hrm/employees/${emp.id}`)}
                      className="text-[12.5px] font-semibold text-[#2563EB] hover:underline truncate block text-right"
                    >
                      {emp.fullName} ({emp.employeeCode})
                    </button>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
                      {EMPLOYMENT_TYPE_LABELS[emp.employmentType]} · {toPersianDigits(empEngs.length)} دوره همکاری ·{' '}
                      {emp.linkedUserId ? 'متصل به حساب کاربری' : 'بدون حساب کاربری تدبیر'}
                    </p>
                  </div>
                  <OceanStatusBadge
                    tone={emp.status === 'active' ? 'success' : emp.status === 'terminated' ? 'danger' : 'info'}
                    label={EMPLOYEE_STATUS_LABELS[emp.status]}
                  />
                </div>
                {isFormer && (
                  <div className="pt-1.5 border-t border-[var(--ocean-border)] space-y-2">
                    {rehireTargetId === emp.id ? (
                      <div className="space-y-1.5">
                        <HrmJalaliDatePicker
                          size="sm"
                          value={rehireDate}
                          onChange={setRehireDate}
                          placeholder="تاریخ استخدام مجدد..."
                        />
                        <OceanInput
                          value={rehireReason}
                          onChange={(e) => setRehireReason(e.target.value)}
                          placeholder="دلیل استخدام مجدد..."
                        />
                        <div className="flex items-center gap-1.5">
                          <OceanButton size="sm" variant="primary" onClick={() => handleConfirmRehire(emp.id)}>
                            تأیید استخدام مجدد (دوره #{toPersianDigits(empEngs.length + 1)})
                          </OceanButton>
                          <OceanButton size="sm" variant="ghost" onClick={() => setRehireTargetId(null)}>
                            انصراف
                          </OceanButton>
                        </div>
                      </div>
                    ) : (
                      <OceanButton
                        size="sm"
                        variant="secondary"
                        onClick={() => setRehireTargetId(emp.id)}
                      >
                        استخدام مجدد با حفظ سوابق
                      </OceanButton>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </OceanPanel>

      {/* Duplicate Detector & Batch Importer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel className="p-4 space-y-3">
          <h4 className="text-[13px] font-bold text-[var(--tadbir-text-primary)]">
            بررسی عدم تکرار پرونده پرسنلی
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <OceanField label="کد پرسنلی پیشنهادی">
              <OceanInput
                value={dupCheckCode}
                onChange={(e) => setDupCheckCode(e.target.value)}
                placeholder="مثلاً PER-101"
              />
            </OceanField>
            <OceanField label="نام کامل">
              <OceanInput
                value={dupCheckName}
                onChange={(e) => setDupCheckName(e.target.value)}
                placeholder="مثلاً سارا رضایی"
              />
            </OceanField>
          </div>
          {duplicates.length > 0 ? (
            <div className="space-y-1.5">
              {duplicates.map((m) => (
                <div
                  key={m.existingEmployeeId}
                  className="p-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-300/60 text-[12px]"
                >
                  <span className="font-semibold">{m.fullName} ({m.employeeCode}):</span>{' '}
                  {m.reasons.join('، ')}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
              برای بررسی عدم تکرار کد پرسنلی یا نام در فضای کاری فعلی، مقدار وارد کنید.
            </p>
          )}
        </OceanPanel>

        <OceanPanel className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-[13px] font-bold text-[var(--tadbir-text-primary)] flex items-center gap-1.5">
              <Upload className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              درون‌ریزی گروهی پرونده کارکنان
            </h4>
            <OceanStatusBadge tone="neutral" label="CSV / JSON" />
          </div>
          <OceanTextarea
            rows={3}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="داده‌های CSV یا JSON کارکنان را وارد کنید..."
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--ocean-ink-muted)]">
              ردیف‌های تکراری یا ناقص بدون آسیب به داده‌ها رد می‌شوند.
            </span>
            <OceanButton size="sm" variant="primary" onClick={handleImport}>
              اجرای درون‌ریزی امن
            </OceanButton>
          </div>
          {importReport && (
            <div className="p-2.5 rounded-xl border border-[var(--ocean-border)] text-[11.5px] space-y-1">
              <p className="font-semibold text-[var(--ocean-ink)]">
                نتیجه: {toPersianDigits(importReport.importedCount)} ثبت موفق ·{' '}
                {toPersianDigits(importReport.rejectedCount)} ردیف ردشده
              </p>
              {importReport.reasons.map((rs, i) => (
                <p key={i} className="text-amber-700 dark:text-amber-300">{rs}</p>
              ))}
            </div>
          )}
        </OceanPanel>
      </div>

      {/* Preserved Full v1 Employee Directory & Department/Position Manager */}
      <HrmStaffStructureTab hrm={v2.hrm} />
    </div>
  );
};

/* ==================== Group C: Organization Structure, Units, Job Levels & Position Assignments ==================== */

export const HrmOrganizationSection: React.FC<{ v2: UseHrmV2Return }> = ({ v2 }) => {
  const [unitCode, setUnitCode] = useState('');
  const [unitName, setUnitName] = useState('');
  const [unitType, setUnitType] = useState<'division' | 'tribe' | 'squad' | 'committee' | 'branch'>('squad');
  const [unitDeptId, setUnitDeptId] = useState(v2.hrm.departments[0]?.id ?? '');

  const [paEmpId, setPaEmpId] = useState(v2.hrm.employees[0]?.id ?? '');
  const [paDeptId, setPaDeptId] = useState(v2.hrm.departments[0]?.id ?? '');
  const [paPosId, setPaPosId] = useState(v2.hrm.positions[0]?.id ?? '');
  const [paType, setPaType] = useState<PositionAssignmentType>('transfer');
  const [paFrom, setPaFrom] = useState(new Date().toISOString().slice(0, 10));
  const [paReason, setPaReason] = useState('');

  const handleCreateUnit = () => {
    const res = v2.createOrganizationalUnit({
      code: unitCode,
      name: unitName,
      unitType,
      departmentId: unitDeptId || null,
      leadEmployeeId: v2.hrm.employees[0]?.id ?? null,
    });
    if (res.ok) {
      setUnitCode('');
      setUnitName('');
    }
  };

  const handleRecordAssignment = () => {
    const res = v2.recordPositionAssignment({
      employeeId: paEmpId,
      departmentId: paDeptId || null,
      positionId: paPosId || null,
      assignmentType: paType,
      effectiveFrom: paFrom,
      effectiveTo: null,
      reason: paReason,
      closePreviousPrimary: paType === 'primary' || paType === 'transfer' || paType === 'promotion',
    });
    if (res.ok) setPaReason('');
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Organizational Units & Job Levels */}
        <OceanPanel className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#2563EB]" />
              واحدهای عملیاتی (Organizational Units) و رده‌های شغلی
            </h3>
            <OceanStatusBadge tone="info" label={`${toPersianDigits(v2.orgUnits.length)} واحد`} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <OceanInput
              value={unitCode}
              onChange={(e) => setUnitCode(e.target.value)}
              placeholder="کد واحد (مثلاً SQD-02)"
            />
            <OceanInput
              value={unitName}
              onChange={(e) => setUnitName(e.target.value)}
              placeholder="عنوان واحد / اسکواد"
            />
            <OceanSelect
              value={unitType}
              onValueChange={(v) => setUnitType(v as typeof unitType)}
              options={[
                { value: 'division', label: 'حوزه / دپارتمان کلان' },
                { value: 'tribe', label: 'قبیله عملیاتی (Tribe)' },
                { value: 'squad', label: 'اسکواد (Squad)' },
                { value: 'committee', label: 'کمیته تخصصی' },
                { value: 'branch', label: 'شعبه منطقه‌ای' },
              ]}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="w-56">
              <OceanSelect
                value={unitDeptId}
                onValueChange={setUnitDeptId}
                options={v2.hrm.departments.map((d) => ({ value: d.id, label: d.name }))}
              />
            </div>
            <OceanButton size="sm" variant="primary" onClick={handleCreateUnit}>
              ثبت واحد عملیاتی
            </OceanButton>
          </div>

          <div className="space-y-2 pt-1">
            {v2.orgUnits.map((u) => {
              const dept = v2.hrm.departments.find((d) => d.id === u.departmentId);
              return (
                <div
                  key={u.id}
                  className="p-2.5 rounded-xl border border-[var(--ocean-border)] flex items-center justify-between text-[12px]"
                >
                  <div>
                    <p className="font-semibold text-[var(--ocean-ink)]">
                      {u.name} <span className="text-[11px] text-[var(--ocean-ink-muted)]">({u.code})</span>
                    </p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                      واحد بالادستی: {dept?.name ?? 'مستقل'} · نوع: {u.unitType}
                    </p>
                  </div>
                  <OceanStatusBadge tone="success" label="فعال" />
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-[var(--ocean-border)]">
            <p className="text-[12px] font-bold text-[var(--ocean-ink)] mb-2">رده‌های شغلی (Job Levels)</p>
            <div className="flex flex-wrap gap-2">
              {v2.jobLevels.map((lvl) => (
                <div
                  key={lvl.id}
                  className="px-3 py-1.5 rounded-xl border border-[var(--ocean-border)] text-[11.5px]"
                >
                  <span className="font-bold text-[#2563EB]">{lvl.code}</span> — {lvl.title}
                </div>
              ))}
            </div>
          </div>
        </OceanPanel>

        {/* Normalized Position Assignment History */}
        <OceanPanel className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <ArrowLeftRight className="w-4 h-4 text-teal-600" />
              تاریخچه انتصاب سمت و انتقال/ارتقا (Position Assignments)
            </h3>
            <OceanStatusBadge
              tone="neutral"
              label={`${toPersianDigits(v2.positionAssignments.length)} سابقه`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <OceanField label="کارمند">
              <OceanSelect
                value={paEmpId}
                onValueChange={setPaEmpId}
                options={v2.hrm.employees.map((e) => ({
                  value: e.id,
                  label: `${e.fullName} (${e.employeeCode})`,
                }))}
              />
            </OceanField>
            <OceanField label="نوع انتصاب">
              <OceanSelect
                value={paType}
                onValueChange={(v) => setPaType(v as PositionAssignmentType)}
                options={Object.entries(POSITION_ASSIGNMENT_TYPE_LABELS).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
            </OceanField>
            <OceanField label="واحد مقصد">
              <OceanSelect
                value={paDeptId}
                onValueChange={setPaDeptId}
                options={v2.hrm.departments.map((d) => ({ value: d.id, label: d.name }))}
              />
            </OceanField>
            <OceanField label="سمت مقصد">
              <OceanSelect
                value={paPosId}
                onValueChange={setPaPosId}
                options={v2.hrm.positions.map((p) => ({ value: p.id, label: p.title }))}
              />
            </OceanField>
            <OceanField label="تاریخ اجرا">
              <HrmJalaliDatePicker value={paFrom} onChange={setPaFrom} />
            </OceanField>
            <OceanField label="دلیل انتقال / ارتقا">
              <OceanInput
                value={paReason}
                onChange={(e) => setPaReason(e.target.value)}
                placeholder="مثلاً ارتقای فصلی یا جابه‌جایی تیم"
              />
            </OceanField>
          </div>
          <div className="flex justify-end">
            <OceanButton size="sm" variant="primary" onClick={handleRecordAssignment}>
              ثبت انتصاب بدون حذف سوابق قبلی
            </OceanButton>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto">
            {v2.positionAssignments.map((pa) => {
              const emp = v2.hrm.employees.find((e) => e.id === pa.employeeId);
              const pos = v2.hrm.positions.find((p) => p.id === pa.positionId);
              const dept = v2.hrm.departments.find((d) => d.id === pa.departmentId);
              return (
                <div
                  key={pa.id}
                  className="p-2.5 rounded-xl border border-[var(--ocean-border)] text-[12px] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--ocean-ink)] truncate">
                      {emp?.fullName ?? pa.employeeId} ← {pos?.title ?? '—'} ({dept?.name ?? '—'})
                    </p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                      از {pa.effectiveFrom} تا {pa.effectiveTo ?? 'ادامه دارد'} · {pa.reason}
                    </p>
                  </div>
                  <OceanStatusBadge
                    tone={pa.effectiveTo === null ? 'success' : 'neutral'}
                    label={POSITION_ASSIGNMENT_TYPE_LABELS[pa.assignmentType]}
                  />
                </div>
              );
            })}
          </div>
        </OceanPanel>
      </div>

      {/* Preserved Department Tree, Reporting Manager Hierarchy & Positions Editor */}
      <OceanPanel className="p-3 bg-blue-50/40 dark:bg-blue-500/5 border-blue-200/60 flex items-center gap-2 text-[12px]">
        <GitBranch className="w-4 h-4 text-[#2563EB] shrink-0" />
        <span>
          محافظت ضدحلقه (Cycle Guard) برای سلسله‌مراتب واحدها و گزارش‌دهی مدیران و محافظت بایگانی واحد با کارکنان فعال در بخش زیر فعال است.
        </span>
      </OceanPanel>
      <HrmStaffStructureTab hrm={v2.hrm} />
    </div>
  );
};
