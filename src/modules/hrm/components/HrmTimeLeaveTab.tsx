import React, { useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  Check,
  Clock,
  FileText,
  Plus,
  X,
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
  ATTENDANCE_STATUS_LABELS,
  CONTRACT_STATUS_LABELS,
  LEAVE_STATUS_LABELS,
  TIMESHEET_STATUS_LABELS,
} from '../types';
import { HrmJalaliDatePicker } from './HrmJalaliDatePicker';
import { formatHrmDateJalali } from '../hrmDateBridge';

type HrmState = ReturnType<typeof useHrm>;

export const HrmTimeContractsTab: React.FC<{ hrm: HrmState }> = ({ hrm }) => {
  const activeEmps = hrm.employees.filter((e) => e.status !== 'archived' && e.status !== 'terminated');
  const [attEmpId, setAttEmpId] = useState(activeEmps[0]?.id ?? '');
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attIn, setAttIn] = useState('09:00');
  const [attOut, setAttOut] = useState('17:30');
  const [attBreak, setAttBreak] = useState('30');

  const [tsEmpId, setTsEmpId] = useState(activeEmps[0]?.id ?? '');
  const [tsProject, setTsProject] = useState('PRJ-STUDIO-Q4 · توسعه ماژول‌ها');
  const [tsTask, setTsTask] = useState('TSK-510');
  const [tsMinutes, setTsMinutes] = useState('120');
  const [tsSummary, setTsSummary] = useState('');

  const handleRecordAttendance = (e: React.FormEvent) => {
    e.preventDefault();
    hrm.recordAttendance({
      employeeId: attEmpId || activeEmps[0]?.id || '',
      date: attDate,
      checkInTime: attIn || null,
      checkOutTime: attOut || null,
      breakMinutes: Number(attBreak) || 0,
      source: 'browser_simulation',
      notes: 'ثبت شبیه‌سازی مرورگر (غیربیومتریک)',
    });
  };

  const handleAddTimesheet = (e: React.FormEvent) => {
    e.preventDefault();
    const res = hrm.addTimesheetEntry({
      employeeId: tsEmpId || activeEmps[0]?.id || '',
      date: new Date().toISOString().slice(0, 10),
      projectRef: tsProject,
      taskRef: tsTask || null,
      durationMinutes: Number(tsMinutes),
      billableFlag: true,
      summary: tsSummary,
    });
    if (res.ok) setTsSummary('');
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/90 dark:bg-slate-800/40 px-4 py-3 text-[12px] text-[var(--ocean-ink-secondary)] flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#2563EB]" />
        <span>
          <strong>شفافیت نمونه آزمایشی:</strong> ثبت ورود/خروج در مرورگر صرفاً شبیه‌سازی حضور بوده و جایگزین احراز هویت فیزیکی یا بیومتریک نیست. تایم‌شیت (کارکرد پروژه‌ها) جدا از حضور روزانه ثبت می‌شود و قراردادها فاقد امضای الکترونیک رسمی یا موتور محاسبه حقوق و مالیات هستند.
        </span>
      </div>

      {/* Contracts + Work Schedules */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <OceanPanel className="space-y-3.5">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2 pb-2 border-b border-[var(--ocean-border-subtle)]">
            <FileText className="w-4 h-4 text-[#2563EB]" />
            قراردادهای همکاری ({toPersianDigits(hrm.contracts.length)})
          </h3>
          <div className="space-y-2.5">
            {hrm.contracts.map((ctr) => {
              const emp = hrm.employees.find((e) => e.id === ctr.employeeId);
              return (
                <div
                  key={ctr.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[13px] font-bold text-[var(--ocean-ink)]">
                        {ctr.title} <span className="text-[11px] font-mono text-[var(--ocean-ink-muted)]">({ctr.contractNumber})</span>
                      </p>
                      <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                        {emp?.fullName ?? '—'} · شروع: <span dir="ltr">{ctr.startDate}</span> ·{' '}
                        {toPersianDigits(ctr.weeklyHours)} ساعت/هفته
                      </p>
                    </div>
                    <OceanStatusBadge
                      tone={ctr.status === 'active' ? 'success' : ctr.status === 'draft' ? 'info' : 'neutral'}
                      label={CONTRACT_STATUS_LABELS[ctr.status]}
                    />
                  </div>
                  <p className="text-[11.5px] text-[var(--ocean-ink-secondary)]">
                    {ctr.fictionalCompensationSummary}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {ctr.status === 'draft' && (
                      <OceanButton
                        size="sm"
                        variant="secondary"
                        onClick={() => hrm.transitionContractStatus(ctr.id, 'active')}
                      >
                        فعال‌سازی قرارداد
                      </OceanButton>
                    )}
                    {ctr.status === 'active' && (
                      <OceanButton
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          hrm.createOrRenewContract({
                            employeeId: ctr.employeeId,
                            title: `تمدید ${ctr.title}`,
                            employmentType: ctr.employmentType,
                            startDate: new Date().toISOString().slice(0, 10),
                            endDate: null,
                            weeklyHours: ctr.weeklyHours,
                            fictionalCompensationSummary: ctr.fictionalCompensationSummary,
                            renewedFromContractId: ctr.id,
                          })
                        }
                      >
                        ثبت تمدید
                      </OceanButton>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>

        <OceanPanel className="space-y-3.5">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2 pb-2 border-b border-[var(--ocean-border-subtle)]">
            <Clock className="w-4 h-4 text-teal-600" />
            برنامه‌های کاری و شیفت‌ها ({toPersianDigits(hrm.workSchedules.length)})
          </h3>
          <div className="space-y-2.5">
            {hrm.workSchedules.map((sch) => {
              const assigned = hrm.scheduleAssignments.filter((a) => a.scheduleId === sch.id).length;
              return (
                <div
                  key={sch.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] p-3 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-[13px] font-bold text-[var(--ocean-ink)]">{sch.name}</p>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                      ساعت: <span dir="ltr">{sch.shiftStartTime} – {sch.shiftEndTime}</span> · منطقه:{' '}
                      <span dir="ltr">{sch.timezone}</span> · استراحت: {toPersianDigits(sch.expectedBreakMinutes)} دقیقه
                    </p>
                  </div>
                  <OceanStatusBadge
                    tone={sch.isOvernight ? 'warning' : 'info'}
                    label={sch.isOvernight ? 'شیفت شبانه' : `${toPersianDigits(assigned)} نفر`}
                  />
                </div>
              );
            })}
          </div>
        </OceanPanel>
      </div>

      {/* Attendance Recorder & Corrections + Timesheets */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <OceanPanel className="space-y-4">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] pb-2 border-b border-[var(--ocean-border-subtle)]">
            ثبت حضور (پشتیبانی از شیفت شبانه) و اصلاح تردد
          </h3>
          <form onSubmit={handleRecordAttendance} className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 items-end">
            <OceanField label="کارمند">
              <OceanSelect value={attEmpId} onChange={(e) => setAttEmpId(e.target.value)}>
                {activeEmps.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName}
                  </option>
                ))}
              </OceanSelect>
            </OceanField>
            <OceanField label="تاریخ">
              <HrmJalaliDatePicker value={attDate} onChange={setAttDate} />
            </OceanField>
            <OceanField label="ورود">
              <OceanInput type="time" dir="ltr" value={attIn} onChange={(e) => setAttIn(e.target.value)} />
            </OceanField>
            <OceanField label="خروج (خالی = خروج ثبت‌نشده)">
              <OceanInput type="time" dir="ltr" value={attOut} onChange={(e) => setAttOut(e.target.value)} />
            </OceanField>
            <OceanField label="استراحت (دقیقه)">
              <OceanInput type="number" min={0} dir="ltr" value={attBreak} onChange={(e) => setAttBreak(e.target.value)} />
            </OceanField>
            <OceanButton type="submit" variant="primary" size="sm">
              ثبت حضور
            </OceanButton>
          </form>

          <div className="space-y-2 pt-1">
            {hrm.attendanceRecords.slice(0, 8).map((rec) => {
              const emp = hrm.employees.find((e) => e.id === rec.employeeId);
              return (
                <div
                  key={rec.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] p-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]"
                >
                  <div>
                    <span className="font-semibold text-[var(--ocean-ink)]">{emp?.fullName ?? '—'}</span>{' '}
                    <span dir="ltr" className="text-[var(--ocean-ink-muted)] tabular-nums">
                      ({rec.date} · {rec.checkInTime ?? '—'} تا {rec.checkOutTime ?? '—'})
                    </span>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                      کارکرد: {toPersianDigits(rec.workedMinutes)} دقیقه
                      {rec.lateMinutes > 0 ? ` · تأخیر: ${toPersianDigits(rec.lateMinutes)} دقیقه` : ''}
                      {rec.checkOutNextDay ? ' · خروج روز بعد' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <OceanStatusBadge
                      tone={rec.status === 'present' ? 'success' : rec.status === 'on_leave' ? 'info' : 'warning'}
                      label={ATTENDANCE_STATUS_LABELS[rec.status]}
                    />
                    {rec.correctionStatus === 'requested' && (
                      <>
                        <OceanButton
                          size="sm"
                          variant="secondary"
                          icon={<Check className="w-3 h-3" />}
                          onClick={() => hrm.reviewAttendanceCorrection(rec.id, 'approved')}
                        >
                          تأیید اصلاح
                        </OceanButton>
                        <OceanButton
                          size="sm"
                          variant="ghost"
                          icon={<X className="w-3 h-3" />}
                          onClick={() => hrm.reviewAttendanceCorrection(rec.id, 'rejected')}
                        >
                          رد
                        </OceanButton>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>

        <OceanPanel className="space-y-4">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] pb-2 border-b border-[var(--ocean-border-subtle)]">
            تایم‌شیت پروژه‌ها و وظایف (مجزا از حضور روزانه)
          </h3>
          <form onSubmit={handleAddTimesheet} className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <OceanField label="کارمند">
                <OceanSelect value={tsEmpId} onChange={(e) => setTsEmpId(e.target.value)}>
                  {activeEmps.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.fullName}
                    </option>
                  ))}
                </OceanSelect>
              </OceanField>
              <OceanField label="پروژه فضای کاری">
                <OceanInput value={tsProject} onChange={(e) => setTsProject(e.target.value)} />
              </OceanField>
              <OceanField label="مدت (دقیقه > ۰)">
                <OceanInput type="number" min={1} dir="ltr" value={tsMinutes} onChange={(e) => setTsMinutes(e.target.value)} />
              </OceanField>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              <OceanField label="مرجع وظیفه">
                <OceanInput value={tsTask} onChange={(e) => setTsTask(e.target.value)} />
              </OceanField>
              <OceanField label="شرح فعالیت" required>
                <OceanInput
                  value={tsSummary}
                  onChange={(e) => setTsSummary(e.target.value)}
                  placeholder="شرح کار انجام‌شده..."
                />
              </OceanField>
              <OceanButton type="submit" variant="primary" size="sm" icon={<Plus className="w-3.5 h-3.5" />}>
                ثبت تایم‌شیت
              </OceanButton>
            </div>
          </form>

          <div className="space-y-2 pt-1">
            {hrm.timesheetEntries.slice(0, 8).map((ts) => {
              const emp = hrm.employees.find((e) => e.id === ts.employeeId);
              return (
                <div
                  key={ts.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] p-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--ocean-ink)] truncate">
                      {emp?.fullName ?? '—'} · {ts.projectRef}
                    </p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)] truncate">
                      {ts.summary} · {toPersianDigits(ts.durationMinutes)} دقیقه
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <OceanStatusBadge
                      tone={ts.status === 'approved' ? 'success' : ts.status === 'rejected' ? 'danger' : 'info'}
                      label={TIMESHEET_STATUS_LABELS[ts.status]}
                    />
                    {ts.status === 'submitted' && (
                      <OceanButton
                        size="sm"
                        variant="secondary"
                        onClick={() => hrm.reviewTimesheetEntry(ts.id, 'approved')}
                      >
                        تأیید
                      </OceanButton>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>
      </div>
    </div>
  );
};

export const HrmLeaveHolidaysTab: React.FC<{ hrm: HrmState }> = ({ hrm }) => {
  const activeEmps = hrm.employees.filter((e) => e.status !== 'archived' && e.status !== 'terminated');
  const [empId, setEmpId] = useState(activeEmps[0]?.id ?? '');
  const [leaveTypeId, setLeaveTypeId] = useState(hrm.leaveTypes[0]?.id ?? '');
  const [startDate, setStartDate] = useState('2026-12-20');
  const [endDate, setEndDate] = useState('2026-12-21');
  const [reasonNote, setReasonNote] = useState('');

  const [holDate, setHolDate] = useState('2026-12-30');
  const [holTitle, setHolTitle] = useState('');

  const handleSubmitLeave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = hrm.submitLeaveRequest({
      employeeId: empId || activeEmps[0]?.id || '',
      leaveTypeId: leaveTypeId || hrm.leaveTypes[0]?.id || '',
      startDate,
      endDate,
      reasonNote,
    });
    if (res.ok) setReasonNote('');
  };

  const handleAddHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    const res = hrm.addHoliday({ date: holDate, title: holTitle, category: 'organizational' });
    if (res.ok) setHolTitle('');
  };

  return (
    <div className="space-y-5">
      {/* Live Leave Balances per Employee */}
      <OceanPanel className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--ocean-border-subtle)]">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#2563EB]" />
            مانده مرخصی سال ۲۰۲۶ (فقط مرخصی‌های تأییدشده کسر می‌شوند)
          </h2>
          <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">
            روزهای تعطیل تقویم فضای کاری از مرخصی کسر نمی‌شوند
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {activeEmps.map((emp) => {
            const primaryType = hrm.leaveTypes[0];
            if (!primaryType) return null;
            const eff = hrm.getEffectiveLeaveBalance(emp.id, primaryType.id, 2026);
            return (
              <div
                key={emp.id}
                className="rounded-xl border border-[var(--ocean-border-subtle)] p-3.5 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-bold text-[var(--ocean-ink)]">{emp.fullName}</span>
                  <span className="text-[13px] font-bold text-[#2563EB] tabular-nums">
                    {toPersianDigits(eff.remainingDays)} روز مانده
                  </span>
                </div>
                <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                  {primaryType.name} · سهمیه: {toPersianDigits(eff.allocatedDays + eff.carriedOverDays)} · مصرف
                  تأییدشده: {toPersianDigits(eff.approvedUsedDays)} · در انتظار: {toPersianDigits(eff.pendingDays)}
                </p>
              </div>
            );
          })}
        </div>
      </OceanPanel>

      {/* Request Composer & Approval Queue + Holidays */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <OceanPanel className="xl:col-span-2 space-y-4">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] pb-2 border-b border-[var(--ocean-border-subtle)]">
            ثبت و مدیریت درخواست‌های مرخصی
          </h3>
          <form onSubmit={handleSubmitLeave} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <OceanField label="کارمند">
              <OceanSelect value={empId} onChange={(e) => setEmpId(e.target.value)}>
                {activeEmps.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName}
                  </option>
                ))}
              </OceanSelect>
            </OceanField>
            <OceanField label="نوع مرخصی">
              <OceanSelect value={leaveTypeId} onChange={(e) => setLeaveTypeId(e.target.value)}>
                {hrm.leaveTypes.map((lt) => (
                  <option key={lt.id} value={lt.id}>
                    {lt.name}
                  </option>
                ))}
              </OceanSelect>
            </OceanField>
            <OceanField label="توضیح (غیرپزشکی)">
              <OceanInput
                value={reasonNote}
                onChange={(e) => setReasonNote(e.target.value)}
                placeholder="مثلاً برنامه‌ریزی شخصی"
              />
            </OceanField>
            <OceanField label="از تاریخ">
              <HrmJalaliDatePicker value={startDate} onChange={setStartDate} />
            </OceanField>
            <OceanField label="تا تاریخ">
              <HrmJalaliDatePicker value={endDate} onChange={setEndDate} />
            </OceanField>
            <OceanButton type="submit" variant="primary" size="sm">
              ارسال درخواست مرخصی
            </OceanButton>
          </form>

          <div className="space-y-2.5 pt-2">
            {hrm.leaveRequests.map((req) => {
              const emp = hrm.employees.find((e) => e.id === req.employeeId);
              const lt = hrm.leaveTypes.find((x) => x.id === req.leaveTypeId);
              return (
                <div
                  key={req.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] p-3 flex flex-wrap items-center justify-between gap-2 text-[12px]"
                >
                  <div>
                    <p className="font-bold text-[var(--ocean-ink)]">
                      {emp?.fullName ?? '—'} · {lt?.name}
                    </p>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)] tabular-nums">
                      {formatHrmDateJalali(req.startDate)} تا {formatHrmDateJalali(req.endDate)} ·{' '}
                      <strong>{toPersianDigits(req.requestedWorkingDays)} روز کاری</strong>
                      {req.excludedHolidayDates.length > 0
                        ? ` (${toPersianDigits(req.excludedHolidayDates.length)} روز تعطیل حذف شد)`
                        : ''}
                    </p>
                    <p className="text-[11.5px] text-[var(--ocean-ink-secondary)] mt-0.5">{req.reasonNote}</p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <OceanStatusBadge
                      tone={req.status === 'approved' ? 'success' : req.status === 'rejected' ? 'danger' : 'info'}
                      label={LEAVE_STATUS_LABELS[req.status]}
                    />
                    {req.status === 'submitted' && (
                      <>
                        <OceanButton
                          size="sm"
                          variant="primary"
                          onClick={() => hrm.decideLeaveRequest(req.id, 'approved')}
                        >
                          تأیید
                        </OceanButton>
                        <OceanButton
                          size="sm"
                          variant="secondary"
                          onClick={() => hrm.decideLeaveRequest(req.id, 'rejected')}
                        >
                          رد
                        </OceanButton>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>

        <OceanPanel className="space-y-4">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] pb-2 border-b border-[var(--ocean-border-subtle)]">
            تقویم تعطیلات فضای کاری ({toPersianDigits(hrm.holidays.length)})
          </h3>
          <form onSubmit={handleAddHoliday} className="space-y-2.5">
            <OceanField label="تاریخ تعطیل">
              <HrmJalaliDatePicker value={holDate} onChange={setHolDate} />
            </OceanField>
            <OceanField label="عنوان مناسبت">
              <OceanInput
                value={holTitle}
                onChange={(e) => setHolTitle(e.target.value)}
                placeholder="مثلاً تعطیل سازمانی زمستان"
              />
            </OceanField>
            <OceanButton type="submit" size="sm" variant="secondary" icon={<Plus className="w-3.5 h-3.5" />}>
              افزودن تعطیل رسمی/سازمانی
            </OceanButton>
          </form>

          <div className="space-y-2">
            {hrm.holidays.map((h) => (
              <div
                key={h.id}
                className="rounded-xl bg-[var(--ocean-surface-muted)] px-3 py-2 flex items-center justify-between text-[12px]"
              >
                <span className="font-medium text-[var(--ocean-ink)]">{h.title}</span>
                <span dir="ltr" className="tabular-nums text-[11.5px] text-[var(--ocean-ink-muted)]">
                  {h.date}
                </span>
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>
    </div>
  );
};
