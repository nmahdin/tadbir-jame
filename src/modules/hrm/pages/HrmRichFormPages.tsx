import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Award,
  Briefcase,
  CheckCircle2,
  Clock,
  FileText,
  History,
  Lock,
  Save,
  Sparkles,
  Users,
} from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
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
import { toPersianDigits } from '../../../core/logic/platformRules';
import { computeWeightedReviewScore } from '../rules';
import {
  CONTRACT_STATUS_LABELS,
  EMPLOYMENT_TYPE_LABELS,
  JOB_OPENING_STATUS_LABELS,
  REVIEW_STATUS_LABELS,
  WORK_MODE_LABELS,
  type EmploymentType,
  type JobOpeningStatus,
  type PerformanceReviewStatus,
  type ReviewScoreItem,
  type WorkMode,
} from '../types';
import { useHrmV2 } from '../v2/useHrmV2';
import { HrmJalaliDatePicker } from '../components/HrmJalaliDatePicker';
import { formatHrmDateJalali } from '../hrmDateBridge';

/* ============================================================================
 * 1. Dedicated Full Page: Create / Edit Employment Contract
 *    Routes: /hrm/contracts/new | /hrm/contracts/:contractId/edit
 * ============================================================================ */

export const HrmContractEditorPage: React.FC = () => {
  const { contractId } = useParams<{ contractId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const v2 = useHrmV2();

  const isEditMode = Boolean(contractId);
  const existing = useMemo(
    () => (contractId ? v2.hrm.contracts.find((c) => c.id === contractId) ?? null : null),
    [contractId, v2.hrm.contracts]
  );

  const preselectedEmployeeId =
    searchParams.get('employeeId') || existing?.employeeId || v2.hrm.employees[0]?.id || '';

  const [employeeId, setEmployeeId] = useState(preselectedEmployeeId);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [employmentType, setEmploymentType] = useState<EmploymentType>(
    existing?.employmentType ?? 'full_time'
  );
  const [startDate, setStartDate] = useState(
    existing?.startDate ?? new Date().toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(existing?.endDate ?? '');
  const [weeklyHours, setWeeklyHours] = useState(String(existing?.weeklyHours ?? 40));
  const [probationDays, setProbationDays] = useState(String(existing?.probationDays ?? 90));
  const [workLocationLabel, setWorkLocationLabel] = useState(
    existing?.workLocationLabel ?? 'تهران — دفتر مرکزی'
  );
  const [compensationSummary, setCompensationSummary] = useState(
    existing?.fictionalCompensationSummary ?? ''
  );
  const [acknowledgementNote, setAcknowledgementNote] = useState(
    existing?.acknowledgementNote ?? ''
  );
  const [renewEndDate, setRenewEndDate] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!existing) return;
    setEmployeeId(existing.employeeId);
    setTitle(existing.title);
    setEmploymentType(existing.employmentType);
    setStartDate(existing.startDate);
    setEndDate(existing.endDate ?? '');
    setWeeklyHours(String(existing.weeklyHours));
    setProbationDays(String(existing.probationDays));
    setWorkLocationLabel(existing.workLocationLabel);
    setCompensationSummary(existing.fictionalCompensationSummary);
    setAcknowledgementNote(existing.acknowledgementNote ?? '');
  }, [existing]);

  if (isEditMode && !existing) {
    return (
      <PageSurface className="space-y-4">
        <PageHeader
          title="قرارداد مورد نظر یافت نشد"
          backTo="/hrm/contracts"
          backLabel="بازگشت به فهرست قراردادها"
        />
        <OceanPanel className="py-10 text-center space-y-3">
          <p className="text-[13.5px] text-[var(--tadbir-text-secondary)]">
            ممکن است این قرارداد حذف شده باشد یا متعلق به فضای کاری دیگری باشد.
          </p>
          <OceanButton onClick={() => navigate('/hrm/contracts')}>
            بازگشت به قراردادها و سوابق
          </OceanButton>
        </OceanPanel>
      </PageSurface>
    );
  }

  const selectedEmployee = v2.hrm.employees.find((e) => e.id === employeeId) ?? null;
  const revisions = existing
    ? v2.contractRevisions.filter((r) => r.contractId === existing.id)
    : [];
  const canManage = v2.activePermission.canManageContracts;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!employeeId) {
      setFormError('انتخاب کارمند الزامی است.');
      return;
    }
    if (!title.trim()) {
      setFormError('عنوان قرارداد را وارد کنید.');
      return;
    }
    if (!startDate) {
      setFormError('تاریخ شروع قرارداد الزامی است.');
      return;
    }
    if (endDate && endDate < startDate) {
      setFormError('تاریخ پایان قرارداد نمی‌تواند پیش از تاریخ شروع باشد.');
      return;
    }

    if (isEditMode && existing) {
      const res = v2.hrm.updateContract(existing.id, {
        title,
        employmentType,
        startDate,
        endDate: endDate || null,
        weeklyHours: Number(weeklyHours) || 40,
        probationDays: Number(probationDays) || 0,
        workLocationLabel,
        fictionalCompensationSummary: compensationSummary,
        acknowledgementNote,
      });
      if (!res.ok) {
        setFormError(res.message);
        return;
      }
      navigate('/hrm/contracts');
      return;
    }

    const res = v2.createContractDraft({
      employeeId,
      title,
      employmentType,
      startDate,
      endDate: endDate || null,
      weeklyHours: Number(weeklyHours) || 40,
      fictionalCompensationSummary:
        compensationSummary.trim() || 'توافق داخلی جبران خدمات و مزایا',
    });
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    navigate('/hrm/contracts');
  };

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow={`منابع انسانی · قراردادها و سوابق`}
        title={isEditMode && existing ? `ویرایش قرارداد ${existing.contractNumber}` : 'ایجاد قرارداد همکاری جدید'}
        subtitle="ثبت و مدیریت مشخصات کامل قرارداد، بازه زمانی با تقویم شمسی، شرایط همکاری و تاریخچه نسخه‌های قفل‌شده."
        backTo="/hrm/contracts"
        backLabel="بازگشت به قراردادها"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {existing && (
              <OceanStatusBadge
                tone={
                  existing.status === 'active'
                    ? 'success'
                    : existing.status === 'draft'
                      ? 'info'
                      : 'neutral'
                }
                label={CONTRACT_STATUS_LABELS[existing.status]}
              />
            )}
            <OceanButton
              variant="primary"
              size="sm"
              icon={<Save className="w-4 h-4" />}
              disabled={!canManage}
              onClick={handleSubmit}
            >
              {isEditMode ? 'ذخیره تغییرات قرارداد' : 'ثبت پیش‌نویس قرارداد'}
            </OceanButton>
          </div>
        }
      />

      {formError && (
        <div className="rounded-[12px] border border-[var(--tadbir-error-border)] bg-[var(--tadbir-error-bg)] px-4 py-3 text-[13px] text-[var(--tadbir-error-fg)]">
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 space-y-5">
          <OceanPanel className="space-y-4">
            <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] pb-2.5 border-b border-[var(--tadbir-border-subtle)] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              مشخصات اصلی قرارداد
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <OceanField label="کارمند طرف قرارداد" required>
                <OceanSelect
                  value={employeeId}
                  disabled={isEditMode}
                  onValueChange={setEmployeeId}
                  options={v2.hrm.employees.map((e) => ({
                    value: e.id,
                    label: `${e.fullName} (${e.employeeCode})`,
                  }))}
                />
              </OceanField>

              <OceanField label="عنوان قرارداد" required>
                <OceanInput
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً قرارداد همکاری تمام‌وقت سال ۱۴۰۵"
                />
              </OceanField>

              <OceanField label="نوع همکاری">
                <OceanSelect
                  value={employmentType}
                  onValueChange={(val) => setEmploymentType(val as EmploymentType)}
                  options={(Object.keys(EMPLOYMENT_TYPE_LABELS) as EmploymentType[]).map((k) => ({
                    value: k,
                    label: EMPLOYMENT_TYPE_LABELS[k],
                  }))}
                />
              </OceanField>

              <OceanField label="محل خدمت">
                <OceanInput
                  value={workLocationLabel}
                  onChange={(e) => setWorkLocationLabel(e.target.value)}
                  placeholder="مثلاً تهران — دفتر مرکزی"
                />
              </OceanField>
            </div>
          </OceanPanel>

          <OceanPanel className="space-y-4">
            <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] pb-2.5 border-b border-[var(--tadbir-border-subtle)] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              زمان‌بندی و ساعت کار (تقویم شمسی)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <OceanField label="تاریخ شروع قرارداد" required>
                <HrmJalaliDatePicker
                  value={startDate}
                  onChange={setStartDate}
                  placeholder="انتخاب تاریخ شروع..."
                />
              </OceanField>

              <OceanField label="تاریخ پایان قرارداد (خالی = نامحدود)">
                <HrmJalaliDatePicker
                  value={endDate}
                  onChange={setEndDate}
                  clearable
                  placeholder="بدون تاریخ پایان"
                />
              </OceanField>

              <OceanField label="ساعت کار هفتگی">
                <OceanInput
                  type="number"
                  min={1}
                  max={60}
                  value={weeklyHours}
                  onChange={(e) => setWeeklyHours(e.target.value)}
                />
              </OceanField>

              <OceanField label="مدت دوره آزمایشی (روز)">
                <OceanInput
                  type="number"
                  min={0}
                  max={180}
                  value={probationDays}
                  onChange={(e) => setProbationDays(e.target.value)}
                />
              </OceanField>
            </div>
          </OceanPanel>

          <OceanPanel className="space-y-4">
            <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] pb-2.5 border-b border-[var(--tadbir-border-subtle)]">
              خلاصه شرایط و توضیحات قرارداد
            </h3>

            <OceanField label="خلاصه جبران خدمات و مزایا">
              <OceanTextarea
                rows={3}
                value={compensationSummary}
                onChange={(e) => setCompensationSummary(e.target.value)}
                placeholder="شرح توافق مزایا، بیمه تکمیلی، پاداش عملکردی و سایر تعهدات..."
              />
            </OceanField>

            <OceanField label="یادداشت‌های داخلی و پیوست‌ها">
              <OceanTextarea
                rows={2}
                value={acknowledgementNote}
                onChange={(e) => setAcknowledgementNote(e.target.value)}
                placeholder="توضیحات تکمیلی برای تیم منابع انسانی..."
              />
            </OceanField>
          </OceanPanel>
        </div>

        {/* Sidebar: Live Preview, Lifecycle Actions & Immutable Revision Timeline */}
        <div className="space-y-5">
          <OceanPanel className="space-y-3">
            <h3 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)] pb-2 border-b border-[var(--tadbir-border-subtle)]">
              خلاصه و وضعیت قرارداد
            </h3>
            <div className="space-y-2.5 text-[12.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--tadbir-text-muted)]">کارمند</span>
                <span className="font-semibold text-[var(--tadbir-text-primary)]">
                  {selectedEmployee?.fullName ?? 'انتخاب نشده'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--tadbir-text-muted)]">نوع همکاری</span>
                <span className="text-[var(--tadbir-text-primary)]">
                  {EMPLOYMENT_TYPE_LABELS[employmentType]}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--tadbir-text-muted)]">شروع (شمسی)</span>
                <span className="tabular-nums font-medium text-[var(--tadbir-text-primary)]">
                  {formatHrmDateJalali(startDate)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--tadbir-text-muted)]">پایان (شمسی)</span>
                <span className="tabular-nums font-medium text-[var(--tadbir-text-primary)]">
                  {endDate ? formatHrmDateJalali(endDate) : 'نامحدود'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--tadbir-text-muted)]">ساعات هفتگی</span>
                <span className="tabular-nums text-[var(--tadbir-text-primary)]">
                  {toPersianDigits(Number(weeklyHours) || 0)} ساعت
                </span>
              </div>
            </div>

            {existing && canManage && (
              <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] space-y-2.5">
                {(existing.status === 'draft' || existing.status === 'pending_approval') && (
                  <OceanButton
                    type="button"
                    variant="primary"
                    size="sm"
                    className="w-full"
                    icon={<CheckCircle2 className="w-4 h-4" />}
                    onClick={() => v2.activateContractWithSnapshot(existing.id)}
                  >
                    فعال‌سازی و قفل نسخه رسمی
                  </OceanButton>
                )}

                {existing.status === 'active' && (
                  <div className="space-y-2">
                    <OceanField label="تمدید تا تاریخ جدید (شمسی)">
                      <HrmJalaliDatePicker
                        value={renewEndDate}
                        onChange={setRenewEndDate}
                        placeholder="انتخاب تاریخ پایان جدید..."
                      />
                    </OceanField>
                    <OceanButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="w-full"
                      disabled={!renewEndDate}
                      onClick={() => {
                        const res = v2.renewContractWithSnapshot(existing.id, renewEndDate);
                        if (res.ok) setRenewEndDate('');
                      }}
                    >
                      ثبت تمدید با نسخه قفل‌شده
                    </OceanButton>
                    <OceanButton
                      type="button"
                      variant="danger"
                      size="sm"
                      className="w-full"
                      onClick={() =>
                        v2.terminateContractWithSnapshot(existing.id, 'خاتمه ثبت‌شده از صفحه قرارداد')
                      }
                    >
                      خاتمه قرارداد
                    </OceanButton>
                  </div>
                )}
              </div>
            )}
          </OceanPanel>

          {existing && (
            <OceanPanel className="space-y-3">
              <h3 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)] pb-2 border-b border-[var(--tadbir-border-subtle)] flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                خط زمانی نسخه‌های قفل‌شده ({toPersianDigits(revisions.length)})
              </h3>
              {revisions.length === 0 ? (
                <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                  هنوز نسخه قفل‌شده‌ای برای این قرارداد ثبت نشده است. با فعال‌سازی یا تمدید، نسخه غیرقابل‌تغییر ذخیره می‌شود.
                </p>
              ) : (
                <div className="space-y-2">
                  {revisions.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-2.5 rounded-[12px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/60 text-[12px] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--tadbir-text-primary)]">
                          نسخه {toPersianDigits(rev.revisionNumber)}
                        </span>
                        <span className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums">
                          {formatHrmDateJalali(rev.frozenAt)}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-[var(--tadbir-text-secondary)]">
                        ثبت‌شده توسط {rev.frozenByName}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </OceanPanel>
          )}
        </div>
      </form>
    </PageSurface>
  );
};

/* ============================================================================
 * 2. Dedicated Full Page: Create / Edit Recruitment Job Opening
 *    Routes: /hrm/recruitment/new | /hrm/recruitment/:jobId/edit
 * ============================================================================ */

export const HrmRecruitmentJobEditorPage: React.FC = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const v2 = useHrmV2();

  const isEditMode = Boolean(jobId);
  const existing = useMemo(
    () => (jobId ? v2.hrm.jobOpenings.find((j) => j.id === jobId) ?? null : null),
    [jobId, v2.hrm.jobOpenings]
  );

  const [title, setTitle] = useState(existing?.title ?? '');
  const [departmentId, setDepartmentId] = useState(
    existing?.departmentId ?? v2.hrm.departments[0]?.id ?? ''
  );
  const [positionId, setPositionId] = useState(existing?.positionId ?? '');
  const [hiringManagerEmployeeId, setHiringManagerEmployeeId] = useState(
    existing?.hiringManagerEmployeeId ?? ''
  );
  const [employmentType, setEmploymentType] = useState<EmploymentType>(
    existing?.employmentType ?? 'full_time'
  );
  const [workMode, setWorkMode] = useState<WorkMode>(existing?.workMode ?? 'hybrid');
  const [locationLabel, setLocationLabel] = useState(existing?.locationLabel ?? 'تهران');
  const [headcountTarget, setHeadcountTarget] = useState(String(existing?.headcountTarget ?? 1));
  const [status, setStatus] = useState<JobOpeningStatus>(existing?.status ?? 'open');
  const [closesAt, setClosesAt] = useState(existing?.closesAt ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [requirementsText, setRequirementsText] = useState(
    existing?.requirements?.join('\n') ?? ''
  );
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!existing) return;
    setTitle(existing.title);
    setDepartmentId(existing.departmentId);
    setPositionId(existing.positionId ?? '');
    setHiringManagerEmployeeId(existing.hiringManagerEmployeeId ?? '');
    setEmploymentType(existing.employmentType);
    setWorkMode(existing.workMode);
    setLocationLabel(existing.locationLabel);
    setHeadcountTarget(String(existing.headcountTarget));
    setStatus(existing.status);
    setClosesAt(existing.closesAt ?? '');
    setDescription(existing.description);
    setRequirementsText(existing.requirements.join('\n'));
  }, [existing]);

  if (isEditMode && !existing) {
    return (
      <PageSurface className="space-y-4">
        <PageHeader
          title="موقعیت شغلی یافت نشد"
          backTo="/hrm/recruitment"
          backLabel="بازگشت به جذب و استخدام"
        />
        <OceanPanel className="py-10 text-center space-y-3">
          <p className="text-[13.5px] text-[var(--tadbir-text-secondary)]">
            موقعیت شغلی درخواستی در فضای کاری فعلی وجود ندارد.
          </p>
          <OceanButton onClick={() => navigate('/hrm/recruitment')}>
            بازگشت به جذب و استخدام
          </OceanButton>
        </OceanPanel>
      </PageSurface>
    );
  }

  const jobApplications = existing
    ? v2.hrm.jobApplications.filter((a) => a.jobOpeningId === existing.id)
    : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim()) {
      setFormError('عنوان موقعیت شغلی الزامی است.');
      return;
    }
    if (!departmentId) {
      setFormError('انتخاب واحد سازمانی الزامی است.');
      return;
    }

    const reqList = requirementsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (isEditMode && existing) {
      const res = v2.hrm.updateJobOpening(existing.id, {
        title,
        departmentId,
        positionId: positionId || null,
        hiringManagerEmployeeId: hiringManagerEmployeeId || null,
        employmentType,
        workMode,
        locationLabel,
        headcountTarget: Number(headcountTarget) || 1,
        status,
        closesAt: closesAt || null,
        description,
        requirements: reqList,
      });
      if (!res.ok) {
        setFormError(res.message);
        return;
      }
      navigate('/hrm/recruitment');
      return;
    }

    const res = v2.hrm.createJobOpening({
      title,
      departmentId,
      positionId: positionId || null,
      hiringManagerEmployeeId: hiringManagerEmployeeId || null,
      employmentType,
      workMode,
      locationLabel,
      headcountTarget: Number(headcountTarget) || 1,
      linkedFormId: null,
      description,
    });
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    if (res.id && (reqList.length > 0 || closesAt || status !== 'open')) {
      v2.hrm.updateJobOpening(res.id, {
        requirements: reqList,
        closesAt: closesAt || null,
        status,
      });
    }
    navigate('/hrm/recruitment');
  };

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="منابع انسانی · جذب و استخدام"
        title={isEditMode && existing ? `ویرایش موقعیت شغلی: ${existing.title}` : 'ایجاد آگهی و موقعیت شغلی جدید'}
        subtitle="تعریف کامل شرح شغل، الزامات تخصصی، واحد درخواست‌کننده، ظرفیت استخدام و زمان‌بندی پذیرش متقاضیان."
        backTo="/hrm/recruitment"
        backLabel="بازگشت به جذب و استخدام"
        actions={
          <OceanButton
            variant="primary"
            size="sm"
            icon={<Save className="w-4 h-4" />}
            onClick={handleSubmit}
          >
            {isEditMode ? 'ذخیره تغییرات آگهی' : 'انتشار موقعیت شغلی'}
          </OceanButton>
        }
      />

      {formError && (
        <div className="rounded-[12px] border border-[var(--tadbir-error-border)] bg-[var(--tadbir-error-bg)] px-4 py-3 text-[13px] text-[var(--tadbir-error-fg)]">
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 space-y-5">
          <OceanPanel className="space-y-4">
            <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] pb-2.5 border-b border-[var(--tadbir-border-subtle)] flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              اطلاعات کلیدی موقعیت شغلی
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <OceanField label="عنوان موقعیت شغلی" required>
                <OceanInput
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً کارشناس ارشد محصول"
                />
              </OceanField>

              <OceanField label="واحد سازمانی" required>
                <OceanSelect
                  value={departmentId}
                  onValueChange={setDepartmentId}
                  options={v2.hrm.departments.map((d) => ({ value: d.id, label: d.name }))}
                />
              </OceanField>

              <OceanField label="سمت سازمانی مرتبط">
                <OceanSelect
                  value={positionId}
                  onValueChange={setPositionId}
                  options={[
                    { value: '', label: 'انتخاب نشده' },
                    ...v2.hrm.positions.map((p) => ({ value: p.id, label: p.title })),
                  ]}
                />
              </OceanField>

              <OceanField label="مدیر استخدام">
                <OceanSelect
                  value={hiringManagerEmployeeId}
                  onValueChange={setHiringManagerEmployeeId}
                  options={[
                    { value: '', label: 'انتخاب نشده' },
                    ...v2.hrm.employees.map((e) => ({ value: e.id, label: e.fullName })),
                  ]}
                />
              </OceanField>

              <OceanField label="نوع همکاری">
                <OceanSelect
                  value={employmentType}
                  onValueChange={(val) => setEmploymentType(val as EmploymentType)}
                  options={(Object.keys(EMPLOYMENT_TYPE_LABELS) as EmploymentType[]).map((k) => ({
                    value: k,
                    label: EMPLOYMENT_TYPE_LABELS[k],
                  }))}
                />
              </OceanField>

              <OceanField label="نحوه حضور">
                <OceanSelect
                  value={workMode}
                  onValueChange={(val) => setWorkMode(val as WorkMode)}
                  options={(Object.keys(WORK_MODE_LABELS) as WorkMode[]).map((k) => ({
                    value: k,
                    label: WORK_MODE_LABELS[k],
                  }))}
                />
              </OceanField>

              <OceanField label="محل خدمت">
                <OceanInput
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  placeholder="مثلاً تهران / دورکاری"
                />
              </OceanField>

              <OceanField label="ظرفیت جذب (نفر)">
                <OceanInput
                  type="number"
                  min={1}
                  max={50}
                  value={headcountTarget}
                  onChange={(e) => setHeadcountTarget(e.target.value)}
                />
              </OceanField>
            </div>
          </OceanPanel>

          <OceanPanel className="space-y-4">
            <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] pb-2.5 border-b border-[var(--tadbir-border-subtle)]">
              شرح موقعیت و الزامات
            </h3>
            <OceanField label="شرح وظایف و مسئولیت‌ها">
              <OceanTextarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="شرح دقیق مسئولیت‌ها، تیم همکار و دستاوردهای مورد انتظار..."
              />
            </OceanField>

            <OceanField label="الزامات و مهارت‌های کلیدی (هر مورد در یک خط)">
              <OceanTextarea
                rows={4}
                value={requirementsText}
                onChange={(e) => setRequirementsText(e.target.value)}
                placeholder={'تسلط بر طراحی فرآیندهای سازمانی\nحداقل ۳ سال سابقه مرتبط\nمهارت ارتباطی و کار تیمی قوی'}
              />
            </OceanField>
          </OceanPanel>
        </div>

        <div className="space-y-5">
          <OceanPanel className="space-y-4">
            <h3 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)] pb-2 border-b border-[var(--tadbir-border-subtle)]">
              تنظیمات انتشار و مهلت پذیرش
            </h3>

            <OceanField label="وضعیت آگهی">
              <OceanSelect
                value={status}
                onValueChange={(val) => setStatus(val as JobOpeningStatus)}
                options={(Object.keys(JOB_OPENING_STATUS_LABELS) as JobOpeningStatus[]).map((k) => ({
                  value: k,
                  label: JOB_OPENING_STATUS_LABELS[k],
                }))}
              />
            </OceanField>

            <OceanField label="مهلت ارسال رزومه (شمسی)">
              <HrmJalaliDatePicker
                value={closesAt}
                onChange={setClosesAt}
                clearable
                placeholder="بدون محدودیت زمانی"
              />
            </OceanField>
          </OceanPanel>

          <OceanPanel className="space-y-3">
            <h3 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)] pb-2 border-b border-[var(--tadbir-border-subtle)] flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              خلاصه وضعیت جذب
            </h3>
            <div className="space-y-2 text-[12.5px]">
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">وضعیت فعلی</span>
                <OceanStatusBadge
                  tone={status === 'open' ? 'success' : status === 'paused' ? 'warning' : 'neutral'}
                  label={JOB_OPENING_STATUS_LABELS[status]}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">ظرفیت هدف</span>
                <span className="tabular-nums font-semibold">
                  {toPersianDigits(Number(headcountTarget) || 1)} نفر
                </span>
              </div>
              {existing && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--tadbir-text-muted)]">تاریخ ایجاد</span>
                    <span className="tabular-nums">{formatHrmDateJalali(existing.openedAt)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--tadbir-text-muted)]">تعداد متقاضیان</span>
                    <span className="tabular-nums font-semibold text-[var(--tadbir-primary-text)]">
                      {toPersianDigits(jobApplications.length)} متقاضی
                    </span>
                  </div>
                </>
              )}
            </div>
          </OceanPanel>
        </div>
      </form>
    </PageSurface>
  );
};

/* ============================================================================
 * 3. Dedicated Full Page: Create / Edit Performance Review
 *    Routes: /hrm/performance/new | /hrm/performance/:reviewId/edit
 * ============================================================================ */

export const HrmPerformanceReviewEditorPage: React.FC = () => {
  const { reviewId } = useParams<{ reviewId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const v2 = useHrmV2();

  const isEditMode = Boolean(reviewId);
  const existing = useMemo(
    () => (reviewId ? v2.hrm.performanceReviews.find((r) => r.id === reviewId) ?? null : null),
    [reviewId, v2.hrm.performanceReviews]
  );

  const [cycleId, setCycleId] = useState(
    existing?.cycleId ?? v2.hrm.reviewCycles[0]?.id ?? ''
  );
  const [employeeId, setEmployeeId] = useState(
    searchParams.get('employeeId') || existing?.employeeId || v2.hrm.employees[0]?.id || ''
  );
  const [status, setStatus] = useState<PerformanceReviewStatus>(
    existing?.status ?? 'manager_reviewed'
  );
  const [selfSummary, setSelfSummary] = useState(existing?.selfSummary ?? '');
  const [managerSummary, setManagerSummary] = useState(existing?.managerSummary ?? '');
  const [developmentPlanNote, setDevelopmentPlanNote] = useState(
    existing?.developmentPlanNote ?? ''
  );

  const selectedCycle = useMemo(
    () => v2.hrm.reviewCycles.find((c) => c.id === cycleId) ?? v2.hrm.reviewCycles[0] ?? null,
    [cycleId, v2.hrm.reviewCycles]
  );

  const [scores, setScores] = useState<ReviewScoreItem[]>(() => {
    if (existing?.scores?.length) return existing.scores;
    return (
      selectedCycle?.criteria.map((c) => ({
        criterionId: c.id,
        selfScore: Math.min(4, c.maxScore),
        managerScore: Math.min(4, c.maxScore),
        comment: '',
      })) ?? []
    );
  });

  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setCycleId(existing.cycleId);
      setEmployeeId(existing.employeeId);
      setStatus(existing.status);
      setSelfSummary(existing.selfSummary);
      setManagerSummary(existing.managerSummary);
      setDevelopmentPlanNote(existing.developmentPlanNote);
      setScores(existing.scores);
    }
  }, [existing]);

  useEffect(() => {
    if (isEditMode || !selectedCycle) return;
    setScores((prev) => {
      const byId = new Map(prev.map((s) => [s.criterionId, s]));
      return selectedCycle.criteria.map((c) => {
        const current = byId.get(c.id);
        return (
          current ?? {
            criterionId: c.id,
            selfScore: Math.min(4, c.maxScore),
            managerScore: Math.min(4, c.maxScore),
            comment: '',
          }
        );
      });
    });
  }, [isEditMode, selectedCycle]);

  if (isEditMode && !existing) {
    return (
      <PageSurface className="space-y-4">
        <PageHeader
          title="فرم ارزیابی عملکرد یافت نشد"
          backTo="/hrm/performance"
          backLabel="بازگشت به عملکرد و توسعه"
        />
        <OceanPanel className="py-10 text-center space-y-3">
          <p className="text-[13.5px] text-[var(--tadbir-text-secondary)]">
            ارزیابی مورد نظر در فضای کاری فعلی وجود ندارد.
          </p>
          <OceanButton onClick={() => navigate('/hrm/performance')}>
            بازگشت به عملکرد و اهداف
          </OceanButton>
        </OceanPanel>
      </PageSurface>
    );
  }

  const liveWeightedScore = selectedCycle
    ? computeWeightedReviewScore(selectedCycle.criteria, scores)
    : null;
  const authScore = existing ? v2.getAuthoritativeScore(existing.id) : null;
  const isLocked = Boolean(authScore?.isFrozenSnapshot);
  const selectedEmployee = v2.hrm.employees.find((e) => e.id === employeeId) ?? null;

  const updateCriterionScore = (
    criterionId: string,
    patch: Partial<Pick<ReviewScoreItem, 'selfScore' | 'managerScore' | 'comment'>>
  ) => {
    setScores((prev) =>
      prev.map((item) =>
        item.criterionId === criterionId ? { ...item, ...patch } : item
      )
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!cycleId) {
      setFormError('انتخاب چرخه ارزیابی الزامی است.');
      return;
    }
    if (!employeeId) {
      setFormError('انتخاب کارمند الزامی است.');
      return;
    }
    const res = v2.hrm.savePerformanceReview({
      reviewId: existing?.id,
      cycleId,
      employeeId,
      scores,
      selfSummary,
      managerSummary,
      developmentPlanNote,
      status,
    });
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    navigate('/hrm/performance');
  };

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="منابع انسانی · عملکرد، اهداف و توسعه"
        title={
          isEditMode && selectedEmployee
            ? `ارزیابی عملکرد: ${selectedEmployee.fullName}`
            : 'ثبت فرم ارزیابی عملکرد جدید'
        }
        subtitle="امتیازدهی وزنی بر اساس شاخص‌های چرخه ارزیابی، ثبت جمع‌بندی مدیر، برنامه توسعه فردی و نهایی‌سازی رسمی."
        backTo="/hrm/performance"
        backLabel="بازگشت به عملکرد و توسعه"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isLocked && <OceanStatusBadge tone="success" label="نسخه نهایی قفل‌شده" />}
            <OceanButton
              variant="primary"
              size="sm"
              icon={<Save className="w-4 h-4" />}
              disabled={isLocked}
              onClick={handleSubmit}
            >
              {isEditMode ? 'ذخیره ارزیابی' : 'ثبت ارزیابی عملکرد'}
            </OceanButton>
          </div>
        }
      />

      {formError && (
        <div className="rounded-[12px] border border-[var(--tadbir-error-border)] bg-[var(--tadbir-error-bg)] px-4 py-3 text-[13px] text-[var(--tadbir-error-fg)]">
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 space-y-5">
          <OceanPanel className="space-y-4">
            <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] pb-2.5 border-b border-[var(--tadbir-border-subtle)] flex items-center gap-2">
              <Award className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              مشخصات چرخه و کارمند
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <OceanField label="چرخه ارزیابی" required>
                <OceanSelect
                  value={cycleId}
                  disabled={isEditMode}
                  onValueChange={setCycleId}
                  options={v2.hrm.reviewCycles.map((c) => ({ value: c.id, label: c.name }))}
                />
              </OceanField>

              <OceanField label="کارمند مورد ارزیابی" required>
                <OceanSelect
                  value={employeeId}
                  disabled={isEditMode}
                  onValueChange={setEmployeeId}
                  options={v2.hrm.employees.map((e) => ({
                    value: e.id,
                    label: `${e.fullName} (${e.employeeCode})`,
                  }))}
                />
              </OceanField>

              <OceanField label="مرحله ارزیابی">
                <OceanSelect
                  value={status}
                  disabled={isLocked}
                  onValueChange={(val) => setStatus(val as PerformanceReviewStatus)}
                  options={(Object.keys(REVIEW_STATUS_LABELS) as PerformanceReviewStatus[]).map(
                    (k) => ({
                      value: k,
                      label: REVIEW_STATUS_LABELS[k],
                    })
                  )}
                />
              </OceanField>
            </div>
          </OceanPanel>

          <OceanPanel className="space-y-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--tadbir-border-subtle)]">
              <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                امتیازدهی شاخص‌های وزنی
              </h3>
              <OceanStatusBadge
                tone="info"
                label={`امتیاز محاسبه‌شده: ${liveWeightedScore !== null ? `${toPersianDigits(liveWeightedScore)}٪` : '—'}`}
              />
            </div>

            {selectedCycle?.criteria.map((cr) => {
              const current: ReviewScoreItem = scores.find((s) => s.criterionId === cr.id) ?? {
                criterionId: cr.id,
                selfScore: 0,
                managerScore: 0,
                comment: '',
              };
              return (
                <div
                  key={cr.id}
                  className="p-4 rounded-[14px] border border-[var(--tadbir-border)] bg-[var(--tadbir-surface-subtle)]/40 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)]">
                        {cr.title}
                      </p>
                      <p className="text-[12px] text-[var(--tadbir-text-muted)]">{cr.description}</p>
                    </div>
                    <OceanStatusBadge
                      tone="neutral"
                      label={`وزن: ${toPersianDigits(cr.weightPercent)}٪ · سقف امتیاز: ${toPersianDigits(cr.maxScore)}`}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
                    <OceanField label={`امتیاز مدیر (۰ تا ${toPersianDigits(cr.maxScore)})`}>
                      <OceanInput
                        type="number"
                        min={0}
                        max={cr.maxScore}
                        step={0.5}
                        disabled={isLocked}
                        value={String(current.managerScore ?? 0)}
                        onChange={(e) =>
                          updateCriterionScore(cr.id, {
                            managerScore: Math.max(
                              0,
                              Math.min(cr.maxScore, Number(e.target.value) || 0)
                            ),
                          })
                        }
                      />
                    </OceanField>
                    <OceanField label={`خودارزیابی (۰ تا ${toPersianDigits(cr.maxScore)})`}>
                      <OceanInput
                        type="number"
                        min={0}
                        max={cr.maxScore}
                        step={0.5}
                        disabled={isLocked}
                        value={String(current.selfScore ?? 0)}
                        onChange={(e) =>
                          updateCriterionScore(cr.id, {
                            selfScore: Math.max(
                              0,
                              Math.min(cr.maxScore, Number(e.target.value) || 0)
                            ),
                          })
                        }
                      />
                    </OceanField>
                    <div className="sm:col-span-2">
                      <OceanField label="یادداشت ارزیاب برای این شاخص">
                        <OceanInput
                          disabled={isLocked}
                          value={current.comment}
                          onChange={(e) =>
                            updateCriterionScore(cr.id, { comment: e.target.value })
                          }
                          placeholder="شواهد عملکردی یا پیشنهاد بهبود..."
                        />
                      </OceanField>
                    </div>
                  </div>
                </div>
              );
            })}
          </OceanPanel>

          <OceanPanel className="space-y-4">
            <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] pb-2.5 border-b border-[var(--tadbir-border-subtle)]">
              جمع‌بندی و برنامه توسعه فردی
            </h3>

            <OceanField label="خودارزیابی کارمند">
              <OceanTextarea
                rows={3}
                disabled={isLocked}
                value={selfSummary}
                onChange={(e) => setSelfSummary(e.target.value)}
                placeholder="خلاصه دستاوردها و چالش‌های دوره از نگاه کارمند..."
              />
            </OceanField>

            <OceanField label="جمع‌بندی نهایی مدیر مستقیم">
              <OceanTextarea
                rows={3}
                disabled={isLocked}
                value={managerSummary}
                onChange={(e) => setManagerSummary(e.target.value)}
                placeholder="نقاط قوت کلیدی، ارزیابی کلی و انتظارات دوره آینده..."
              />
            </OceanField>

            <OceanField label="برنامه توسعه و آموزش پیشنهادی">
              <OceanTextarea
                rows={3}
                disabled={isLocked}
                value={developmentPlanNote}
                onChange={(e) => setDevelopmentPlanNote(e.target.value)}
                placeholder="دوره‌ها، مهارت‌ها و اقدامات رشد شغلی برای فصل آینده..."
              />
            </OceanField>
          </OceanPanel>
        </div>

        <div className="space-y-5">
          <OceanPanel className="space-y-3">
            <h3 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)] pb-2 border-b border-[var(--tadbir-border-subtle)]">
              نتیجه وزنی و وضعیت نهایی‌سازی
            </h3>
            <div className="rounded-[14px] bg-[var(--tadbir-surface-subtle)] p-4 text-center space-y-1">
              <p className="text-[12px] text-[var(--tadbir-text-muted)]">امتیاز کل وزنی</p>
              <p className="text-[28px] font-bold text-[var(--tadbir-primary-text)] tabular-nums">
                {liveWeightedScore !== null ? `${toPersianDigits(liveWeightedScore)}٪` : '—'}
              </p>
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                {selectedCycle?.name ?? 'چرخه ارزیابی'}
              </p>
            </div>

            <div className="space-y-2 text-[12.5px] pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">کارمند</span>
                <span className="font-semibold text-[var(--tadbir-text-primary)]">
                  {selectedEmployee?.fullName ?? '—'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">وضعیت</span>
                <OceanStatusBadge tone="info" label={REVIEW_STATUS_LABELS[status]} />
              </div>
              {existing?.updatedAt && (
                <div className="flex items-center justify-between">
                  <span className="text-[var(--tadbir-text-muted)]">آخرین بروزرسانی</span>
                  <span className="tabular-nums">{formatHrmDateJalali(existing.updatedAt)}</span>
                </div>
              )}
            </div>

            {existing && !isLocked && v2.activePermission.canFinalizeReviews && (
              <div className="pt-3 border-t border-[var(--tadbir-border-subtle)]">
                <OceanButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  icon={<Lock className="w-3.5 h-3.5" />}
                  onClick={() =>
                    v2.finalizeReviewWithImmutableSnapshot(existing.id, v2.reviewTemplates[0]?.id)
                  }
                >
                  نهایی‌سازی و قفل نسخه ارزیابی
                </OceanButton>
              </div>
            )}
          </OceanPanel>

          {existing && (
            <OceanPanel className="space-y-2.5">
              <h3 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)] pb-2 border-b border-[var(--tadbir-border-subtle)] flex items-center gap-1.5">
                <History className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                خط زمانی وضعیت ارزیابی
              </h3>
              <div className="space-y-2 text-[12px]">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--tadbir-text-muted)]">آخرین ویرایش</span>
                  <span className="tabular-nums">{formatHrmDateJalali(existing.updatedAt)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--tadbir-text-muted)]">تاریخ نهایی‌سازی</span>
                  <span className="tabular-nums">
                    {formatHrmDateJalali(existing.finalizedAt, 'نهایی نشده')}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--tadbir-text-muted)]">تاریخ انتشار به کارمند</span>
                  <span className="tabular-nums">
                    {formatHrmDateJalali(existing.releasedAt, 'منتشر نشده')}
                  </span>
                </div>
              </div>
            </OceanPanel>
          )}
        </div>
      </form>
    </PageSurface>
  );
};
