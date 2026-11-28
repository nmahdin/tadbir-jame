import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Plus,
  ShieldAlert,
  UserCheck,
  UserMinus,
  UserPlus,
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
import { Checkbox } from '../../../components/ui/Checkbox';
import type { useHrm } from '../useHrm';
import {
  APPLICATION_STAGE_LABELS,
  EMPLOYMENT_TYPE_LABELS,
  WORK_MODE_LABELS,
  type ApplicationStage,
  type EmploymentType,
  type ProcessKind,
  type WorkMode,
} from '../types';

type HrmState = ReturnType<typeof useHrm>;

export const HrmRecruitmentTab: React.FC<{ hrm: HrmState }> = ({ hrm }) => {
  const [showOpeningForm, setShowOpeningForm] = useState(false);
  const [openTitle, setOpenTitle] = useState('');
  const [openDeptId, setOpenDeptId] = useState(hrm.departments[0]?.id ?? '');
  const [openEmpType, setOpenEmpType] = useState<EmploymentType>('full_time');
  const [openWorkMode, setOpenWorkMode] = useState<WorkMode>('hybrid');
  const [openFormId, setOpenFormId] = useState('');
  const [openDesc, setOpenDesc] = useState('');

  const [showCandForm, setShowCandForm] = useState(false);
  const [candOpeningId, setCandOpeningId] = useState(hrm.jobOpenings[0]?.id ?? '');
  const [candName, setCandName] = useState('');
  const [candEmail, setCandEmail] = useState('');
  const [candPhone, setCandPhone] = useState('');
  const [candRole, setCandRole] = useState('');

  const handleCreateOpening = (e: React.FormEvent) => {
    e.preventDefault();
    const res = hrm.createJobOpening({
      title: openTitle,
      departmentId: openDeptId || hrm.departments[0]?.id || '',
      positionId: null,
      hiringManagerEmployeeId: hrm.employees[0]?.id ?? null,
      employmentType: openEmpType,
      workMode: openWorkMode,
      locationLabel: 'تهران',
      headcountTarget: 1,
      linkedFormId: openFormId || null,
      description: openDesc,
    });
    if (res.ok) {
      setOpenTitle('');
      setOpenDesc('');
      setShowOpeningForm(false);
    }
  };

  const handleCreateCandidate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = hrm.addCandidateApplication({
      jobOpeningId: candOpeningId || hrm.jobOpenings[0]?.id || '',
      fullName: candName,
      email: candEmail,
      phone: candPhone,
      sourceLabel: 'ثبت مستقیم در ATS',
      currentRoleLabel: candRole,
      skills: [],
    });
    if (res.ok) {
      setCandName('');
      setCandEmail('');
      setCandPhone('');
      setCandRole('');
      setShowCandForm(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-blue-200/80 dark:border-blue-500/25 bg-blue-50/70 dark:bg-blue-500/10 px-4 py-3 text-[12px] text-blue-900 dark:text-blue-200 flex items-start gap-2.5">
        <FileSpreadsheet className="w-4 h-4 shrink-0 mt-0.5 text-[#2563EB]" />
        <span>
          <strong>مرز دقیق ATS:</strong> اتصال فرم‌های فرم‌ساز به موقعیت شغلی به‌صورت اختیاری انجام می‌شود؛ پاسخ‌های عمومی فرم‌ها خودکار به نامزد، کارمند، مخاطب CRM یا کاربر تدبیر تبدیل نمی‌شوند. تبدیل نامزد به کارمند تنها با اقدام صریح و بدون ایجاد حساب کاربری خودکار انجام می‌گیرد.
        </span>
      </div>

      {/* Job Openings */}
      <OceanPanel className="space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--ocean-border-subtle)]">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">
            موقعیت‌های شغلی باز و تاریخچه جذب ({toPersianDigits(hrm.jobOpenings.length)})
          </h2>
          <OceanButton
            size="sm"
            variant="primary"
            icon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => setShowOpeningForm((v) => !v)}
          >
            {showOpeningForm ? 'بستن فرم' : 'موقعیت شغلی جدید'}
          </OceanButton>
        </div>

        {showOpeningForm && (
          <form
            onSubmit={handleCreateOpening}
            className="rounded-2xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <OceanField label="عنوان موقعیت شغلی" required>
                <OceanInput
                  value={openTitle}
                  onChange={(e) => setOpenTitle(e.target.value)}
                  placeholder="مثلاً کارشناس تضمین کیفیت"
                />
              </OceanField>
              <OceanField label="واحد سازمانی">
                <OceanSelect value={openDeptId} onChange={(e) => setOpenDeptId(e.target.value)}>
                  {hrm.departments
                    .filter((d) => d.status === 'active')
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                </OceanSelect>
              </OceanField>
              <OceanField label="اتصال اختیاری به فرم فرم‌ساز">
                <OceanSelect value={openFormId} onChange={(e) => setOpenFormId(e.target.value)}>
                  <option value="">— بدون فرم متصل —</option>
                  {hrm.wsForms.map((f) => {
                    const verNum =
                      f.versions.find((v) => v.id === f.currentVersionId)?.versionNumber ??
                      f.versions.length;
                    return (
                      <option key={f.id} value={f.id}>
                        {f.title} (نسخه {toPersianDigits(verNum)})
                      </option>
                    );
                  })}
                </OceanSelect>
              </OceanField>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <OceanField label="نوع همکاری">
                <OceanSelect
                  value={openEmpType}
                  onChange={(e) => setOpenEmpType(e.target.value as EmploymentType)}
                >
                  {(Object.keys(EMPLOYMENT_TYPE_LABELS) as EmploymentType[]).map((k) => (
                    <option key={k} value={k}>
                      {EMPLOYMENT_TYPE_LABELS[k]}
                    </option>
                  ))}
                </OceanSelect>
              </OceanField>
              <OceanField label="شیوه حضور">
                <OceanSelect
                  value={openWorkMode}
                  onChange={(e) => setOpenWorkMode(e.target.value as WorkMode)}
                >
                  {(Object.keys(WORK_MODE_LABELS) as WorkMode[]).map((k) => (
                    <option key={k} value={k}>
                      {WORK_MODE_LABELS[k]}
                    </option>
                  ))}
                </OceanSelect>
              </OceanField>
              <OceanField label="شرح مختصر">
                <OceanInput
                  value={openDesc}
                  onChange={(e) => setOpenDesc(e.target.value)}
                  placeholder="خلاصه نیازمندی‌ها و مسئولیت‌ها..."
                />
              </OceanField>
            </div>
            <div className="flex justify-end">
              <OceanButton type="submit" size="sm" variant="primary">
                انتشار موقعیت شغلی
              </OceanButton>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {hrm.jobOpenings.map((opening) => {
            const dept = hrm.departments.find((d) => d.id === opening.departmentId);
            const linkedForm = hrm.wsForms.find((f) => f.id === opening.linkedFormId);
            const appCount = hrm.jobApplications.filter((a) => a.jobOpeningId === opening.id).length;
            return (
              <div
                key={opening.id}
                className="rounded-2xl border border-[var(--ocean-border-subtle)] p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[13.5px] font-bold text-[var(--ocean-ink)]">{opening.title}</p>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                      {opening.code} · {dept?.name ?? '—'} · {EMPLOYMENT_TYPE_LABELS[opening.employmentType]} ·{' '}
                      {WORK_MODE_LABELS[opening.workMode]}
                    </p>
                  </div>
                  <OceanStatusBadge
                    tone={opening.status === 'open' ? 'success' : 'neutral'}
                    label={opening.status === 'open' ? 'باز' : opening.status}
                  />
                </div>
                <p className="text-[12px] text-[var(--ocean-ink-secondary)]">{opening.description}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--ocean-border-subtle)] text-[11.5px]">
                  <span className="text-[var(--ocean-ink-muted)]">
                    متقاضیان: <strong className="text-[var(--ocean-ink)]">{toPersianDigits(appCount)}</strong>
                    {linkedForm ? ` · فرم متصل: ${linkedForm.title} (v${opening.linkedFormVersion})` : ''}
                  </span>
                  {opening.status === 'open' && (
                    <OceanButton
                      size="sm"
                      variant="ghost"
                      onClick={() => hrm.updateJobOpeningStatus(opening.id, 'paused')}
                    >
                      توقف موقت
                    </OceanButton>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </OceanPanel>

      {/* Candidates & Applications Funnel */}
      <OceanPanel className="space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--ocean-border-subtle)]">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">
            قیف درخواست‌های استخدام و تبدیل صریح به کارمند ({toPersianDigits(hrm.jobApplications.length)})
          </h2>
          <OceanButton
            size="sm"
            variant="secondary"
            icon={<UserPlus className="w-3.5 h-3.5" />}
            onClick={() => setShowCandForm((v) => !v)}
          >
            {showCandForm ? 'بستن فرم' : 'ثبت متقاضی جدید'}
          </OceanButton>
        </div>

        {showCandForm && (
          <form
            onSubmit={handleCreateCandidate}
            className="rounded-2xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <OceanField label="موقعیت شغلی" required>
                <OceanSelect value={candOpeningId} onChange={(e) => setCandOpeningId(e.target.value)}>
                  {hrm.jobOpenings.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title}
                    </option>
                  ))}
                </OceanSelect>
              </OceanField>
              <OceanField label="نام و نام خانوادگی متقاضی" required>
                <OceanInput
                  value={candName}
                  onChange={(e) => setCandName(e.target.value)}
                  placeholder="مثلاً فرهاد سهرابی"
                />
              </OceanField>
              <OceanField label="نقش فعلی / تخصص">
                <OceanInput
                  value={candRole}
                  onChange={(e) => setCandRole(e.target.value)}
                  placeholder="مثلاً مهندس QA"
                />
              </OceanField>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <OceanField label="ایمیل نمونه">
                <OceanInput
                  dir="ltr"
                  value={candEmail}
                  onChange={(e) => setCandEmail(e.target.value)}
                  placeholder="candidate@demo-mail.ir"
                />
              </OceanField>
              <OceanField label="شماره تماس نمونه">
                <OceanInput
                  dir="ltr"
                  value={candPhone}
                  onChange={(e) => setCandPhone(e.target.value)}
                  placeholder="09123334455"
                />
              </OceanField>
            </div>
            <div className="flex justify-end">
              <OceanButton type="submit" size="sm" variant="primary">
                افزودن به قیف استخدام
              </OceanButton>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {hrm.jobApplications.map((app) => {
            const cand = hrm.candidates.find((c) => c.id === app.candidateId);
            const opening = hrm.jobOpenings.find((o) => o.id === app.jobOpeningId);
            const convertedEmp = app.convertedEmployeeId
              ? hrm.employees.find((e) => e.id === app.convertedEmployeeId)
              : null;

            return (
              <div
                key={app.id}
                className="rounded-2xl border border-[var(--ocean-border-subtle)] p-4 space-y-3"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[14px] font-bold text-[var(--ocean-ink)]">
                        {cand?.fullName ?? 'نامزد'}
                      </span>
                      <OceanStatusBadge
                        tone={app.stage === 'hired' ? 'success' : app.stage === 'rejected' ? 'danger' : 'info'}
                        label={APPLICATION_STAGE_LABELS[app.stage]}
                      />
                      {app.assessmentScore !== null && (
                        <span className="text-[11.5px] font-semibold text-[#2563EB] bg-blue-50 dark:bg-blue-500/15 px-2 py-0.5 rounded-lg tabular-nums">
                          ارزیابی: {toPersianDigits(app.assessmentScore)}/۱۰۰
                        </span>
                      )}
                    </div>
                    <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
                      موقعیت: {opening?.title ?? '—'} · منبع: {cand?.sourceLabel} · مصاحبه‌ها:{' '}
                      {toPersianDigits(app.interviews.length)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <OceanSelect
                      fullWidth={false}
                      aria-label={`تغییر مرحله ${cand?.fullName}`}
                      value={app.stage}
                      onChange={(e) => hrm.updateApplicationStage(app.id, e.target.value as ApplicationStage)}
                      className="min-w-[160px]"
                    >
                      {(Object.keys(APPLICATION_STAGE_LABELS) as ApplicationStage[]).map((st) => (
                        <option key={st} value={st}>
                          {APPLICATION_STAGE_LABELS[st]}
                        </option>
                      ))}
                    </OceanSelect>

                    {convertedEmp ? (
                      <Link
                        to={`/hrm/employees/${convertedEmp.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-3 py-1.5 text-[12px] font-semibold hover:underline"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>پرونده {convertedEmp.employeeCode}</span>
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </Link>
                    ) : (
                      <OceanButton
                        size="sm"
                        variant="primary"
                        icon={<UserCheck className="w-3.5 h-3.5" />}
                        onClick={() => hrm.convertCandidateToEmployee(app.id)}
                      >
                        تبدیل صریح به کارمند
                      </OceanButton>
                    )}
                  </div>
                </div>

                {app.demoOfferSummary && (
                  <p className="text-[12px] text-[var(--ocean-ink-secondary)] rounded-xl bg-[var(--ocean-surface-muted)] px-3 py-2">
                    <strong>پیشنهاد نمایشی:</strong> {app.demoOfferSummary}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </OceanPanel>
    </div>
  );
};

export const HrmLifecycleTab: React.FC<{ hrm: HrmState }> = ({ hrm }) => {
  const [kind, setKind] = useState<ProcessKind>('onboarding');
  const [employeeId, setEmployeeId] = useState(hrm.employees[0]?.id ?? '');
  const [templateId, setTemplateId] = useState(hrm.onboardingTemplates[0]?.id ?? '');
  const [exitReason, setExitReason] = useState('');

  const handleStartProcess = (e: React.FormEvent) => {
    e.preventDefault();
    hrm.startOnboardingOrOffboarding({
      employeeId: employeeId || hrm.employees[0]?.id || '',
      kind,
      templateId: templateId || null,
      title: '',
      targetEndDate: new Date().toISOString().slice(0, 10),
      exitReason: kind === 'offboarding' ? exitReason : undefined,
    });
    setExitReason('');
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-amber-200/80 dark:border-amber-500/25 bg-amber-50/75 dark:bg-amber-500/10 px-4 py-3 text-[12px] text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>مرز ایمن دسترسی‌ها:</strong> فرآیند آغاز همکاری هیچ نقش یا عضویت پلتفرمی را خودکار اعطا نمی‌کند و فرآیند خاتمه همکاری نیز هرگز حساب کاربری تدبیر را حذف نمی‌کند؛ بلکه صرفاً درخواست لغو دسترسی فضای کاری را ثبت و سوابق تاریخی کارمند را حفظ می‌کند.
        </span>
      </div>

      {/* Start New Onboarding/Offboarding Process */}
      <OceanPanel className="space-y-3.5">
        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-[#2563EB]" />
          شروع فرآیند جدید آغاز یا خاتمه همکاری
        </h3>
        <form onSubmit={handleStartProcess} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <OceanField label="نوع فرآیند">
            <OceanSelect value={kind} onChange={(e) => setKind(e.target.value as ProcessKind)}>
              <option value="onboarding">آغاز همکاری (Onboarding)</option>
              <option value="offboarding">خاتمه همکاری (Offboarding)</option>
            </OceanSelect>
          </OceanField>
          <OceanField label="کارمند">
            <OceanSelect value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
              {hrm.employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName} ({e.employeeCode})
                </option>
              ))}
            </OceanSelect>
          </OceanField>
          <OceanField label={kind === 'offboarding' ? 'دلیل خاتمه همکاری' : 'قالب چک‌لیست'}>
            {kind === 'offboarding' ? (
              <OceanInput
                value={exitReason}
                onChange={(e) => setExitReason(e.target.value)}
                placeholder="مثلاً پایان قرارداد توافقی"
              />
            ) : (
              <OceanSelect value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                <option value="">— چک‌لیست استاندارد —</option>
                {hrm.onboardingTemplates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </OceanSelect>
            )}
          </OceanField>
          <OceanButton type="submit" variant="primary">
            شروع فرآیند
          </OceanButton>
        </form>
      </OceanPanel>

      {/* Active & Completed Processes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {hrm.onboardingProcesses.map((proc) => {
          const emp = hrm.employees.find((e) => e.id === proc.employeeId);
          const doneCount = proc.steps.filter((s) => s.status === 'completed').length;
          return (
            <OceanPanel key={proc.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[var(--ocean-border-subtle)]">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[13.5px] font-bold text-[var(--ocean-ink)]">{proc.title}</span>
                    <OceanStatusBadge
                      tone={proc.kind === 'onboarding' ? 'info' : 'warning'}
                      label={proc.kind === 'onboarding' ? 'آغاز همکاری' : 'خاتمه همکاری'}
                    />
                  </div>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)] mt-0.5">
                    {emp?.fullName ?? '—'} · پیشرفت: {toPersianDigits(doneCount)} از{' '}
                    {toPersianDigits(proc.steps.length)} گام
                  </p>
                </div>
                <OceanStatusBadge
                  tone={proc.status === 'completed' ? 'success' : 'neutral'}
                  label={proc.status === 'completed' ? 'تکمیل‌شده' : 'در حال اجرا'}
                />
              </div>

              <div className="space-y-1.5">
                {proc.steps.map((step) => (
                  <div
                    key={step.id}
                    className="p-2 rounded-xl hover:bg-[var(--ocean-surface-muted)]"
                  >
                    <Checkbox
                      checked={step.status === 'completed'}
                      onChange={() => hrm.toggleProcessStep(proc.id, step.id)}
                      size="sm"
                      label={
                        <span
                          className={
                            step.status === 'completed'
                              ? 'line-through text-[var(--ocean-ink-muted)] text-[12px]'
                              : 'text-[var(--ocean-ink)] font-medium text-[12px]'
                          }
                        >
                          {step.title}
                        </span>
                      }
                      description={`مسئول: ${step.assignedActorName} · سررسید: ${step.dueDate}${step.linkedTaskRef ? ` · وظیفه: ${step.linkedTaskRef}` : ''}`}
                    />
                  </div>
                ))}
              </div>

              {proc.kind === 'offboarding' && proc.status !== 'completed' && (
                <div className="pt-2 border-t border-[var(--ocean-border-subtle)] flex justify-end">
                  <OceanButton
                    size="sm"
                    variant="secondary"
                    icon={<UserMinus className="w-3.5 h-3.5" />}
                    onClick={() => hrm.completeOffboardingAndTerminate(proc.id)}
                  >
                    تکمیل و ثبت خاتمه همکاری (حفظ تاریخچه)
                  </OceanButton>
                </div>
              )}
            </OceanPanel>
          );
        })}
      </div>
    </div>
  );
};
