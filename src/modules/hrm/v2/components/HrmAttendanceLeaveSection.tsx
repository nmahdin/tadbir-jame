import React, { useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Check,
  Clock,
  Play,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
} from '../../../../shared/ocean-ui/OceanPrimitives';
import { ToggleSwitch } from '../../../../components/ui/ToggleSwitch';
import { toPersianDigits } from '../../../../core/logic/platformRules';
import { LEAVE_STATUS_LABELS } from '../../types';
import { HrmLeaveHolidaysTab, HrmTimeContractsTab } from '../../components/HrmTimeLeaveTab';
import { HrmJalaliDatePicker } from '../../components/HrmJalaliDatePicker';
import { formatHrmDateJalali } from '../../hrmDateBridge';
import { LEAVE_LEDGER_ENTRY_LABELS } from '../types';
import type { UseHrmV2Return } from '../useHrmV2';

/* ==================== Group G: Work Calendars, Shifts, Attendance Corrections & Period Timesheets ==================== */

export const HrmAttendanceSection: React.FC<{ v2: UseHrmV2Return }> = ({ v2 }) => {
  const [shiftCode, setShiftCode] = useState('');
  const [shiftName, setShiftName] = useState('');
  const [shiftStart, setShiftStart] = useState('09:00');
  const [shiftEnd, setShiftEnd] = useState('17:30');
  const [shiftOvernight, setShiftOvernight] = useState(false);

  const [tsEmpId, setTsEmpId] = useState(v2.hrm.employees[0]?.id ?? '');
  const [tsStart, setTsStart] = useState('2026-11-21');
  const [tsEnd, setTsEnd] = useState('2026-11-27');
  const [tsProjectId, setTsProjectId] = useState('none');

  // Attendance Correction Submission
  const [corrRecId, setCorrRecId] = useState(v2.hrm.attendanceRecords[0]?.id ?? '');
  const [corrIn, setCorrIn] = useState('08:30');
  const [corrOut, setCorrOut] = useState('17:00');
  const [corrReason, setCorrReason] = useState('');

  // Schedule Exception & Shift Swap
  const [excEmpId, setExcEmpId] = useState(v2.hrm.employees[0]?.id ?? '');
  const [excDate, setExcDate] = useState('2026-12-03');
  const [excType, setExcType] = useState<'remote_override' | 'half_day' | 'special_shift' | 'day_off_swap'>('remote_override');
  const [excReason, setExcReason] = useState('');

  const [swapReqEmpId, setSwapReqEmpId] = useState(v2.hrm.employees[0]?.id ?? '');
  const [swapTargetEmpId, setSwapTargetEmpId] = useState(v2.hrm.employees[1]?.id ?? v2.hrm.employees[0]?.id ?? '');
  const [swapDate, setSwapDate] = useState('2026-12-05');
  const [swapReason, setSwapReason] = useState('');

  const handleAddShift = () => {
    const res = v2.createShiftDefinition({
      code: shiftCode,
      name: shiftName,
      startTime: shiftStart,
      endTime: shiftEnd,
      breakMinutes: 30,
      isOvernight: shiftOvernight,
      graceLateMinutes: 15,
      overtimeThresholdMinutes: 480,
    });
    if (res.ok) {
      setShiftCode('');
      setShiftName('');
    }
  };

  const handleSubmitPeriod = () => {
    if (!tsEmpId) return;
    const proj = v2.wsFinanceProjects.find((p) => p.id === tsProjectId);
    v2.createTimesheetPeriod({
      employeeId: tsEmpId,
      periodKind: 'weekly',
      periodStart: tsStart,
      periodEnd: tsEnd,
      projectSummaryNote: proj
        ? `مرتبط با پروژه ${proj.code} (${proj.name}) — گزارش کارکرد HR`
        : 'کارکرد هفتگی ثبت‌شده در تایم‌شیت HR',
    });
  };

  const handleSubmitCorrection = () => {
    if (!corrRecId || !corrReason.trim()) return;
    const res = v2.submitAttendanceCorrection({
      attendanceRecordId: corrRecId,
      requestedCheckIn: corrIn,
      requestedCheckOut: corrOut,
      reason: corrReason,
    });
    if (res.ok) setCorrReason('');
  };

  const handleAddException = () => {
    if (!excEmpId || !excReason.trim()) return;
    const res = v2.createScheduleException({
      employeeId: excEmpId,
      date: excDate,
      exceptionType: excType,
      reason: excReason,
    });
    if (res.ok) setExcReason('');
  };

  const handleRequestSwap = () => {
    const res = v2.createShiftSwapRequest({
      requesterEmployeeId: swapReqEmpId,
      targetEmployeeId: swapTargetEmpId,
      swapDate,
      reason: swapReason,
    });
    if (res.ok) setSwapReason('');
  };

  return (
    <div className="space-y-5">
      {/* Work Calendars & Shift Definitions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#2563EB]" />
              تقویم‌های کاری و تعریف شیفت‌ها (شامل شیفت شب و اضافه‌کاری)
            </h3>
            <OceanStatusBadge
              tone="info"
              label={`${toPersianDigits(v2.shiftDefinitions.length)} شیفت`}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <OceanInput
              value={shiftCode}
              onChange={(e) => setShiftCode(e.target.value)}
              placeholder="کد شیفت (SHF-EVE)"
            />
            <OceanInput
              value={shiftName}
              onChange={(e) => setShiftName(e.target.value)}
              placeholder="عنوان شیفت"
            />
            <OceanInput type="time" value={shiftStart} onChange={(e) => setShiftStart(e.target.value)} />
            <OceanInput type="time" value={shiftEnd} onChange={(e) => setShiftEnd(e.target.value)} />
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ToggleSwitch
                checked={shiftOvernight}
                onChange={setShiftOvernight}
                ariaLabel="شیفت شبانه عبوری از نیمه‌شب"
              />
              <span className="text-[12px] text-[var(--ocean-ink)]">شیفت شبانه (عبور از نیمه‌شب)</span>
            </div>
            <OceanButton size="sm" variant="primary" onClick={handleAddShift}>
              افزودن شیفت
            </OceanButton>
          </div>
          <div className="space-y-2 text-[12px]">
            {v2.shiftDefinitions.map((sh) => (
              <div
                key={sh.id}
                className="p-2.5 rounded-xl border border-[var(--ocean-border)] flex items-center justify-between"
              >
                <div>
                  <p className="font-semibold text-[var(--ocean-ink)]">
                    {sh.code} — {sh.name}
                  </p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                    {sh.startTime} تا {sh.endTime} · استراحت: {toPersianDigits(sh.breakMinutes)} دقیقه · آستانه اضافه‌کاری:{' '}
                    {toPersianDigits(sh.overtimeThresholdMinutes)} دقیقه
                  </p>
                </div>
                <OceanStatusBadge
                  tone={sh.isOvernight ? 'warning' : 'success'}
                  label={sh.isOvernight ? 'شیفت شبانه' : 'روزانه'}
                />
              </div>
            ))}
          </div>
        </OceanPanel>

        {/* Attendance Correction Requests with Before/After History */}
        <OceanPanel className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-teal-600" />
              درخواست‌های اصلاح تردد با حفظ تاریخچه قبل و بعد
            </h3>
            <OceanStatusBadge
              tone={v2.reports.pendingAttendanceCorrectionsCount > 0 ? 'warning' : 'success'}
              label={`${toPersianDigits(v2.reports.pendingAttendanceCorrectionsCount)} در انتظار`}
            />
          </div>
          {v2.hrm.attendanceRecords.length > 0 && (
            <div className="p-2.5 rounded-xl bg-[var(--ocean-surface-muted)] space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <OceanSelect
                  value={corrRecId}
                  onValueChange={setCorrRecId}
                  options={v2.hrm.attendanceRecords.slice(0, 12).map((r) => {
                    const e = v2.hrm.employees.find((x) => x.id === r.employeeId);
                    return { value: r.id, label: `${e?.fullName ?? r.employeeId} (${r.date})` };
                  })}
                />
                <OceanInput type="time" value={corrIn} onChange={(e) => setCorrIn(e.target.value)} />
                <OceanInput type="time" value={corrOut} onChange={(e) => setCorrOut(e.target.value)} />
              </div>
              <div className="flex items-center gap-2">
                <OceanInput
                  value={corrReason}
                  onChange={(e) => setCorrReason(e.target.value)}
                  placeholder="دلیل درخواست اصلاح تردد (الزامی)..."
                />
                <OceanButton size="sm" variant="secondary" onClick={handleSubmitCorrection} disabled={!corrReason.trim()}>
                  ثبت درخواست اصلاح
                </OceanButton>
              </div>
            </div>
          )}
          <div className="space-y-2.5 text-[12px]">
            {v2.attendanceCorrections.map((c) => {
              const emp = v2.hrm.employees.find((e) => e.id === c.employeeId);
              return (
                <div
                  key={c.id}
                  className="p-3 rounded-xl border border-[var(--ocean-border)] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--ocean-ink)]">
                      {emp?.fullName ?? c.employeeId} — {c.workDate}
                    </span>
                    <OceanStatusBadge
                      tone={c.status === 'approved' ? 'success' : c.status === 'rejected' ? 'danger' : 'warning'}
                      label={c.status === 'approved' ? 'تأییدشده' : c.status === 'rejected' ? 'ردشده' : 'در انتظار'}
                    />
                  </div>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)] tabular-nums">
                    ثبت قبلی: {c.previousCheckIn ?? '—'} تا {c.previousCheckOut ?? 'فاقد خروج'} ← درخواستی:{' '}
                    {c.requestedCheckIn ?? '—'} تا {c.requestedCheckOut ?? '—'}
                  </p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">دلیل: {c.reason}</p>
                  {c.status === 'pending' && (
                    <div className="flex items-center gap-2">
                      <OceanButton
                        size="sm"
                        variant="primary"
                        icon={<Check className="w-3.5 h-3.5" />}
                        onClick={() => v2.decideAttendanceCorrection(c.id, 'approved')}
                      >
                        تأیید و اعمال اصلاح
                      </OceanButton>
                      <OceanButton
                        size="sm"
                        variant="danger"
                        icon={<X className="w-3.5 h-3.5" />}
                        onClick={() => v2.decideAttendanceCorrection(c.id, 'rejected')}
                      >
                        رد درخواست
                      </OceanButton>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </OceanPanel>
      </div>

      {/* Schedule Exceptions & Shift Swaps Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">
              استثناهای برنامه کاری (Schedule Exceptions)
            </h4>
            <OceanStatusBadge tone="neutral" label={`${toPersianDigits(v2.scheduleExceptions.length)} مورد`} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <OceanSelect
              value={excEmpId}
              onValueChange={setExcEmpId}
              options={v2.hrm.employees.map((e) => ({ value: e.id, label: e.fullName }))}
            />
            <OceanSelect
              value={excType}
              onValueChange={(val) => setExcType(val as typeof excType)}
              options={[
                { value: 'remote_override', label: 'دورکاری موردی' },
                { value: 'half_day', label: 'نیم‌روز کاری' },
                { value: 'special_shift', label: 'شیفت ویژه' },
                { value: 'day_off_swap', label: 'جابه‌جایی روز استراحت' },
              ]}
            />
            <HrmJalaliDatePicker value={excDate} onChange={setExcDate} placeholder="تاریخ استثنا..." />
            <OceanInput
              value={excReason}
              onChange={(e) => setExcReason(e.target.value)}
              placeholder="دلیل استثنا..."
            />
          </div>
          <div className="flex justify-end">
            <OceanButton size="sm" variant="secondary" onClick={handleAddException} disabled={!excReason.trim()}>
              ثبت استثنای برنامه کاری
            </OceanButton>
          </div>
          {v2.scheduleExceptions.length > 0 && (
            <div className="space-y-1.5 text-[11.5px]">
              {v2.scheduleExceptions.slice(0, 4).map((ex) => {
                const emp = v2.hrm.employees.find((e) => e.id === ex.employeeId);
                return (
                  <div key={ex.id} className="p-2 rounded-lg bg-[var(--ocean-surface-muted)] flex items-center justify-between">
                    <span>
                      <strong>{emp?.fullName ?? ex.employeeId}</strong> · {ex.date} ({ex.reason})
                    </span>
                    <OceanStatusBadge tone="info" label={ex.exceptionType} />
                  </div>
                );
              })}
            </div>
          )}
        </OceanPanel>

        <OceanPanel className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">
              درخواست‌های جابه‌جایی شیفت (Shift Swaps)
            </h4>
            <OceanStatusBadge tone="info" label={`${toPersianDigits(v2.shiftSwapRequests.length)} درخواست`} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <OceanSelect
              value={swapReqEmpId}
              onValueChange={setSwapReqEmpId}
              options={v2.hrm.employees.map((e) => ({ value: e.id, label: `درخواست‌دهنده: ${e.fullName}` }))}
            />
            <OceanSelect
              value={swapTargetEmpId}
              onValueChange={setSwapTargetEmpId}
              options={v2.hrm.employees.map((e) => ({ value: e.id, label: `جایگزین: ${e.fullName}` }))}
            />
            <HrmJalaliDatePicker value={swapDate} onChange={setSwapDate} placeholder="تاریخ جابه‌جایی..." />
            <OceanInput
              value={swapReason}
              onChange={(e) => setSwapReason(e.target.value)}
              placeholder="علت جابه‌جایی..."
            />
          </div>
          <div className="flex justify-end">
            <OceanButton size="sm" variant="secondary" onClick={handleRequestSwap}>
              ثبت درخواست جابه‌جایی شیفت
            </OceanButton>
          </div>
          <div className="space-y-1.5 text-[11.5px]">
            {v2.shiftSwapRequests.slice(0, 4).map((sw) => {
              const rEmp = v2.hrm.employees.find((e) => e.id === sw.requesterEmployeeId);
              const tEmp = v2.hrm.employees.find((e) => e.id === sw.targetEmployeeId);
              return (
                <div key={sw.id} className="p-2 rounded-lg border border-[var(--ocean-border)] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {rEmp?.fullName ?? sw.requesterEmployeeId} ↔ {tEmp?.fullName ?? sw.targetEmployeeId} ({sw.swapDate})
                  </span>
                  {sw.status === 'pending' ? (
                    <div className="flex items-center gap-1">
                      <OceanButton size="sm" variant="primary" onClick={() => v2.decideShiftSwapRequest(sw.id, 'approved')}>
                        تأیید
                      </OceanButton>
                      <OceanButton size="sm" variant="danger" onClick={() => v2.decideShiftSwapRequest(sw.id, 'rejected')}>
                        رد
                      </OceanButton>
                    </div>
                  ) : (
                    <OceanStatusBadge tone={sw.status === 'approved' ? 'success' : 'danger'} label={sw.status === 'approved' ? 'تأییدشده' : 'ردشده'} />
                  )}
                </div>
              );
            })}
          </div>
        </OceanPanel>
      </div>

      {/* Period Timesheets Container with Finance Boundary Guard */}
      <OceanPanel className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">
              تایم‌شیت دوره‌ای (هفتگی / ماهانه) — مرز صریح با ماژول مالی
            </h4>
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">
              ثبت و تأیید تایم‌شیت صرفاً برای گزارش‌گیری کارکرد HR و پروژه است و هیچ سند حقوق یا هزینه خودکاری در ماژول مالی ایجاد نمی‌کند.
            </p>
          </div>
          <OceanStatusBadge tone="neutral" label="بدون ایجاد خودکار سند مالی" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          <OceanSelect
            value={tsEmpId}
            onValueChange={setTsEmpId}
            options={v2.hrm.employees.map((e) => ({ value: e.id, label: e.fullName }))}
          />
          <OceanSelect
            value={tsProjectId}
            onValueChange={setTsProjectId}
            options={[
              { value: 'none', label: 'پروژه مرجع (اختیاری)' },
              ...v2.wsFinanceProjects.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` })),
            ]}
          />
          <HrmJalaliDatePicker value={tsStart} onChange={setTsStart} placeholder="شروع دوره..." />
          <HrmJalaliDatePicker value={tsEnd} onChange={setTsEnd} placeholder="پایان دوره..." />
          <OceanButton size="sm" variant="primary" onClick={handleSubmitPeriod}>
            ارسال دوره هفتگی
          </OceanButton>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[12px]">
          {v2.timesheetPeriods.map((tp) => {
            const emp = v2.hrm.employees.find((e) => e.id === tp.employeeId);
            return (
              <div key={tp.id} className="p-3 rounded-xl border border-[var(--ocean-border)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--ocean-ink)]">
                    {emp?.fullName ?? tp.employeeId} ({formatHrmDateJalali(tp.periodStart)} تا{' '}
                    {formatHrmDateJalali(tp.periodEnd)})
                  </span>
                  <OceanStatusBadge
                    tone={tp.status === 'approved' ? 'success' : tp.status === 'rejected' ? 'danger' : 'info'}
                    label={`${toPersianDigits(tp.totalHours)} ساعت · ${
                      tp.status === 'approved' ? 'تأییدشده' : tp.status === 'rejected' ? 'ردشده' : 'ارسال‌شده'
                    }`}
                  />
                </div>
                {tp.projectSummaryNote && (
                  <p className="text-[11px] text-[var(--ocean-ink-secondary)]">{tp.projectSummaryNote}</p>
                )}
                <p className="text-[10.5px] text-[var(--ocean-ink-muted)]">{tp.financeBoundaryNote}</p>
                {tp.status === 'submitted' && (
                  <div className="flex items-center gap-1.5 pt-1">
                    <OceanButton size="sm" variant="primary" onClick={() => v2.decideTimesheetPeriod(tp.id, 'approved')}>
                      تأیید تایم‌شیت (بدون سند مالی)
                    </OceanButton>
                    <OceanButton size="sm" variant="danger" onClick={() => v2.decideTimesheetPeriod(tp.id, 'rejected')}>
                      رد برای بازبینی
                    </OceanButton>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </OceanPanel>

      {/* Preserved Full v1 Schedules, Attendance & Timesheet Entries */}
      <HrmTimeContractsTab hrm={v2.hrm} />
    </div>
  );
};

/* ==================== Group H: Auditable Leave Balance Ledger, Policies, Accrual & Reversal ==================== */

export const HrmLeaveSection: React.FC<{ v2: UseHrmV2Return }> = ({ v2 }) => {
  const [selectedEmpId, setSelectedEmpId] = useState(v2.hrm.employees[0]?.id ?? '');
  const [selectedLeaveTypeId, setSelectedLeaveTypeId] = useState(v2.hrm.leaveTypes[0]?.id ?? '');
  const [adjDelta, setAdjDelta] = useState('1');
  const [adjNote, setAdjNote] = useState('');
  const [accrualPeriod, setAccrualPeriod] = useState('2026-12');
  const [polName, setPolName] = useState('');
  const [polAnnual, setPolAnnual] = useState('26');
  const [polCarry, setPolCarry] = useState('9');

  const canApproveLeave = v2.activePermission.canApproveLeave;
  const ledgerSummary = v2.getLeaveLedgerSummary(selectedEmpId, selectedLeaveTypeId, 2026);
  const filteredEntries = v2.leaveBalanceEntries.filter(
    (e) =>
      (!selectedEmpId || e.employeeId === selectedEmpId) &&
      (!selectedLeaveTypeId || e.leaveTypeId === selectedLeaveTypeId)
  );

  const handleManualAdjustment = () => {
    const res = v2.recordManualLeaveAdjustment({
      employeeId: selectedEmpId,
      leaveTypeId: selectedLeaveTypeId,
      deltaDays: Number(adjDelta),
      note: adjNote,
    });
    if (res.ok) setAdjNote('');
  };

  const handleSavePolicy = () => {
    if (!polName.trim() || !selectedLeaveTypeId) return;
    const res = v2.upsertLeavePolicy({
      leaveTypeId: selectedLeaveTypeId,
      name: polName,
      annualEntitlementDays: Number(polAnnual) || 26,
      carryOverCapDays: Number(polCarry) || 9,
      allowNegativeBalance: false,
      excludeHolidaysFromCount: true,
      requiresWorkflowApproval: true,
    });
    if (res.ok) setPolName('');
  };

  return (
    <div className="space-y-5">
      {/* Leave Policies & Holiday Calendar Boundary Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">سیاست‌های مرخصی (Leave Policies)</h4>
            <OceanStatusBadge tone="info" label={`${toPersianDigits(v2.leavePolicies.length)} سیاست فعال`} />
          </div>
          <div className="space-y-1.5 text-[11.5px]">
            {v2.leavePolicies.map((pol) => (
              <div key={pol.id} className="p-2.5 rounded-xl bg-[var(--ocean-surface-muted)] flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[var(--ocean-ink)]">{pol.name}</span>
                <span className="text-[var(--ocean-ink-muted)] tabular-nums">
                  سقف سالانه: {toPersianDigits(pol.annualEntitlementDays)} روز · انتقال مجاز: {toPersianDigits(pol.carryOverCapDays)} روز ·{' '}
                  {pol.excludeHolidaysFromCount ? 'تعطیلات کسر نمی‌شود' : 'شامل تعطیلات'}
                </span>
              </div>
            ))}
          </div>
          {v2.activePermission.canConfigureHrAdmin && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
              <div className="sm:col-span-2">
                <OceanInput
                  value={polName}
                  onChange={(e) => setPolName(e.target.value)}
                  placeholder="عنوان سیاست جدید..."
                />
              </div>
              <OceanInput
                type="number"
                value={polAnnual}
                onChange={(e) => setPolAnnual(e.target.value)}
                placeholder="سهمیه سالانه"
              />
              <OceanButton size="sm" variant="secondary" onClick={handleSavePolicy} disabled={!polName.trim()}>
                ذخیره سیاست
              </OceanButton>
            </div>
          )}
        </OceanPanel>

        <OceanPanel className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">تقویم تعطیلات رسمی (عدم کسر از مانده مرخصی)</h4>
            <OceanStatusBadge tone="success" label={`${toPersianDigits(v2.hrm.holidays.length)} روز تعطیل`} />
          </div>
          <div className="flex flex-wrap gap-2 text-[11.5px]">
            {v2.hrm.holidays.map((h) => (
              <div key={h.id} className="px-2.5 py-1.5 rounded-xl border border-emerald-300/60 bg-emerald-50/50 dark:bg-emerald-500/10">
                <span className="font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">{h.date}</span> — {h.title}
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>
      {/* Auditable Leave Balance Ledger (Scenario E) */}
      <OceanPanel className="p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#2563EB]" />
              دفترکل قابل ممیزی مانده مرخصی (Auditable Leave Balance Ledger)
            </h3>
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
              مانده از جمع جبری سهمیه افتتاحیه + استحقاق دوره‌ای + تعدیلات − کسر مرخصی تأییدشده + برگشت لغو محاسبه می‌شود (بدون کسر مضاعف).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-48">
              <OceanSelect
                value={selectedEmpId}
                onValueChange={setSelectedEmpId}
                options={v2.hrm.employees.map((e) => ({ value: e.id, label: e.fullName }))}
              />
            </div>
            <div className="w-44">
              <OceanSelect
                value={selectedLeaveTypeId}
                onValueChange={setSelectedLeaveTypeId}
                options={v2.hrm.leaveTypes.map((lt) => ({ value: lt.id, label: lt.name }))}
              />
            </div>
          </div>
        </div>

        {/* Ledger KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div className="p-3 rounded-xl bg-[var(--ocean-surface-muted)] border border-[var(--ocean-border)]">
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">افتتاحیه + استحقاق</p>
            <p className="text-[18px] font-bold text-[var(--ocean-ink)] tabular-nums mt-0.5">
              {toPersianDigits(ledgerSummary.openingDays + ledgerSummary.accruedDays)} روز
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[var(--ocean-surface-muted)] border border-[var(--ocean-border)]">
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">تعدیلات دستی</p>
            <p className="text-[18px] font-bold text-[#2563EB] tabular-nums mt-0.5">
              {toPersianDigits(ledgerSummary.manualAdjustmentDays)} روز
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[var(--ocean-surface-muted)] border border-[var(--ocean-border)]">
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">مصرف خالص تأییدشده</p>
            <p className="text-[18px] font-bold text-rose-600 tabular-nums mt-0.5">
              {toPersianDigits(ledgerSummary.netConsumedDays)} روز
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[var(--ocean-surface-muted)] border border-[var(--ocean-border)]">
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">در انتظار تأیید</p>
            <p className="text-[18px] font-bold text-amber-600 tabular-nums mt-0.5">
              {toPersianDigits(ledgerSummary.pendingRequestedDays)} روز
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-300/60">
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300">مانده قابل استفاده دفترکل</p>
            <p className="text-[18px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5">
              {toPersianDigits(ledgerSummary.availableDays)} روز
            </p>
          </div>
        </div>

        {/* Manual Adjustment + Accrual Runner */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
          <div className="p-3 rounded-xl border border-[var(--ocean-border)] space-y-2">
            <p className="text-[12px] font-bold text-[var(--ocean-ink)]">ثبت تعدیل دستی در دفترکل</p>
            <div className="grid grid-cols-3 gap-2">
              <OceanInput
                type="number"
                value={adjDelta}
                onChange={(e) => setAdjDelta(e.target.value)}
                placeholder="+/- روز"
              />
              <div className="col-span-2">
                <OceanInput
                  value={adjNote}
                  onChange={(e) => setAdjNote(e.target.value)}
                  placeholder="دلیل ممیزی تعدیل (الزامی)..."
                />
              </div>
            </div>
            <div className="flex justify-end">
              <OceanButton size="sm" variant="secondary" onClick={handleManualAdjustment}>
                ثبت در دفترکل مرخصی
              </OceanButton>
            </div>
          </div>

          <div className="p-3 rounded-xl border border-[var(--ocean-border)] space-y-2">
            <p className="text-[12px] font-bold text-[var(--ocean-ink)]">اجرای قانون استحقاق دوره‌ای (Accrual)</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="w-36">
                <OceanInput
                  value={accrualPeriod}
                  onChange={(e) => setAccrualPeriod(e.target.value)}
                  placeholder="YYYY-MM"
                />
              </div>
              {v2.leaveAccrualRules.map((rule) => (
                <OceanButton
                  key={rule.id}
                  size="sm"
                  variant="primary"
                  icon={<Play className="w-3.5 h-3.5" />}
                  onClick={() => v2.runLeaveAccrualRule(rule.id, accrualPeriod)}
                >
                  اجرای «{rule.name}»
                </OceanButton>
              ))}
            </div>
          </div>
        </div>

        {/* Leave Requests with Ledger Approval & Safe Reversal */}
        <div className="space-y-2">
          <h4 className="text-[12.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
            <CalendarDays className="w-4 h-4 text-teal-600" />
            تأیید هماهنگ با دفترکل و لغو با برگشت دقیق مانده (Reversal)
          </h4>
          {v2.hrm.leaveRequests.map((req) => {
            const emp = v2.hrm.employees.find((e) => e.id === req.employeeId);
            const lt = v2.hrm.leaveTypes.find((t) => t.id === req.leaveTypeId);
            const linkedWf = v2.wsWorkflowInstances.find((wf) => wf.sourceEntityId === req.id);
            return (
              <div
                key={req.id}
                className="p-3 rounded-xl border border-[var(--ocean-border)] flex flex-wrap items-center justify-between gap-2 text-[12px]"
              >
                <div>
                  <p className="font-semibold text-[var(--ocean-ink)]">
                    {emp?.fullName ?? req.employeeId} — {lt?.name ?? req.leaveTypeId} ({req.startDate} تا {req.endDate})
                  </p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                    {toPersianDigits(req.requestedWorkingDays)} روز کاری (تعطیلات حذف شده) · {req.reasonNote}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {linkedWf && (
                    <OceanStatusBadge
                      tone={linkedWf.status === 'completed' ? 'success' : 'info'}
                      label={`گردش کار: ${linkedWf.status}`}
                    />
                  )}
                  <OceanStatusBadge
                    tone={
                      req.status === 'approved'
                        ? 'success'
                        : req.status === 'rejected' || req.status === 'cancelled'
                          ? 'neutral'
                          : 'warning'
                    }
                    label={LEAVE_STATUS_LABELS[req.status]}
                  />
                  {req.status === 'submitted' && !linkedWf && (
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      onClick={() => v2.routeLeaveToWorkflow(req.id)}
                    >
                      ارسال به گردش کار (Workflows)
                    </OceanButton>
                  )}
                  {req.status === 'submitted' && canApproveLeave && (
                    <OceanButton
                      size="sm"
                      variant="primary"
                      onClick={() => v2.approveLeaveWithLedger(req.id)}
                    >
                      تأیید + کسر دفترکل
                    </OceanButton>
                  )}
                  {req.status === 'approved' && canApproveLeave && (
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      icon={<RotateCcw className="w-3.5 h-3.5" />}
                      onClick={() => v2.cancelApprovedLeaveWithReversal(req.id)}
                    >
                      لغو + برگشت مانده
                    </OceanButton>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Ledger Entries Audit Table */}
        <div className="space-y-1.5 max-h-52 overflow-y-auto pt-1 border-t border-[var(--ocean-border)]">
          {filteredEntries.map((en) => (
            <div
              key={en.id}
              className="px-3 py-2 rounded-lg bg-[var(--ocean-surface-muted)] flex flex-wrap items-center justify-between gap-2 text-[11.5px]"
            >
              <div>
                <span className="font-semibold text-[var(--ocean-ink)]">
                  {LEAVE_LEDGER_ENTRY_LABELS[en.entryType]}
                </span>{' '}
                — <span className="text-[var(--ocean-ink-muted)]">{en.note}</span>
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                <span
                  className={
                    en.deltaDays >= 0
                      ? 'font-bold text-emerald-600 dark:text-emerald-400'
                      : 'font-bold text-rose-600 dark:text-rose-400'
                  }
                >
                  {en.deltaDays > 0 ? `+${toPersianDigits(en.deltaDays)}` : toPersianDigits(en.deltaDays)} روز
                </span>
                <span className="text-[10.5px] text-[var(--ocean-ink-muted)]">{en.createdAt}</span>
              </div>
            </div>
          ))}
        </div>
      </OceanPanel>

      {/* Preserved Full v1 Leave Request Submission, Holidays & Absences */}
      <HrmLeaveHolidaysTab hrm={v2.hrm} />
    </div>
  );
};
