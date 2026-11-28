import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, UserPlus } from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import {
  OceanButton,
  OceanSegmentedTabs,
  OceanStatusBadge,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { useHrmV2 } from '../v2/useHrmV2';
import {
  HrmEmployeesSection,
  HrmOrganizationSection,
  HrmOverviewSection,
} from '../v2/components/HrmOverviewAndOrgSection';
import {
  HrmContractsSection,
  HrmLifecycleSection,
  HrmRecruitmentSection,
} from '../v2/components/HrmRecruitmentLifecycleContractsSection';
import {
  HrmAttendanceSection,
  HrmLeaveSection,
} from '../v2/components/HrmAttendanceLeaveSection';
import {
  HrmAdminSection,
  HrmPerformanceSection,
  HrmReportsSection,
  HrmSelfServiceSection,
  HrmTrainingSkillsSection,
} from '../v2/components/HrmPerformanceTrainingReportsAdminSection';

export type HrmSectionId =
  | 'overview'
  | 'employees'
  | 'organization'
  | 'recruitment'
  | 'lifecycle'
  | 'contracts'
  | 'attendance'
  | 'leave'
  | 'performance'
  | 'training'
  | 'self-service'
  | 'reports'
  | 'admin';

const SECTION_META: Record<HrmSectionId, { title: string; subtitle: string; path: string }> = {
  overview: {
    title: 'نمای کلی منابع انسانی (HRM 2.0)',
    subtitle:
      'داشبورد اجرایی منابع انسانی: وضعیت جمعیت فعال، جذب و پیشنهادها، حضور و اصلاح تردد، دفترکل مرخصی، هشدار انقضای قرارداد و ممیزی.',
    path: '/hrm',
  },
  employees: {
    title: 'کارکنان، پرونده‌ها و درون‌ریزی (Employees)',
    subtitle:
      'مدیریت کامل پرونده پرسنلی، فیلتر وضعیت کارکنان، تشخیص تکراری، دوره‌های همکاری و درون‌ریزی امن داده‌های نمایشی.',
    path: '/hrm/employees',
  },
  organization: {
    title: 'ساختار سازمانی، واحدها و سمت‌ها (Organization)',
    subtitle:
      'درخت واحدهای سازمانی، واحدهای عملیاتی، رده‌های شغلی، تاریخچه انتصاب سمت بدون حذف سوابق و سلسله‌مراتب گزارش‌دهی.',
    path: '/hrm/organization',
  },
  recruitment: {
    title: 'جذب، استخدام و پیشنهاد همکاری (ATS 2.0)',
    subtitle:
      'موقعیت‌های باز، قیف قابل پیکربندی، مصاحبه و ارزیابی، پیشنهاد همکاری نمایشی و تبدیل تکرارپذیر به کارمند بدون ایجاد خودکار کاربر.',
    path: '/hrm/recruitment',
  },
  lifecycle: {
    title: 'آغاز و خاتمه همکاری (Onboarding & Offboarding)',
    subtitle:
      'چک‌لیست آغاز همکاری با کنترل وابستگی گام‌ها، هشدار تأخیر، درخواست دسترسی و ثبت سند خروج با حفظ کامل سوابق.',
    path: '/hrm/lifecycle',
  },
  contracts: {
    title: 'قراردادها و اسنپ‌شات‌های قفل‌شده (Contracts)',
    subtitle:
      'مدیریت قراردادهای نمایشی همکاری، محافظت تداخل بازه، قفل غیرقابل‌تغییر مفاد هنگام فعال‌سازی و رادار انقضای ۳۰/۶۰/۹۰ روزه.',
    path: '/hrm/contracts',
  },
  attendance: {
    title: 'حضور، شیفت و تایم‌شیت دوره‌ای (Attendance & Time)',
    subtitle:
      'تقویم کاری، تعریف شیفت‌های روزانه و شبانه، محاسبه اضافه‌کاری، درخواست اصلاح تردد با تاریخچه قبل/بعد و تایم‌شیت مجزا از مالی.',
    path: '/hrm/attendance',
  },
  leave: {
    title: 'مرخصی، دفترکل مانده و تعطیلات (Leave Ledger)',
    subtitle:
      'دفترکل قابل ممیزی مرخصی (افتتاحیه، استحقاق دوره‌ای، کسر تأییدشده، تعدیل و برگشت دقیق هنگام لغو) با حذف خودکار تعطیلات.',
    path: '/hrm/leave',
  },
  performance: {
    title: 'عملکرد، الگوها و توسعه فردی (Performance)',
    subtitle:
      'الگوهای قابل استفاده مجدد ارزیابی، قفل اسنپ‌شات غیرقابل‌تغییر پس از نهایی‌سازی، بازخورد همکار، اهداف و برنامه توسعه.',
    path: '/hrm/performance',
  },
  training: {
    title: 'آموزش، مهارت‌ها و ماتریس شکاف (Training & Skills)',
    subtitle:
      'ماتریس شکاف مهارتی سمت‌های شغلی، تفکیک مهارت خوداظهار از تأیید رسمی، کاتالوگ آموزش HR و پیگیری انقضای گواهی‌نامه‌ها.',
    path: '/hrm/training',
  },
  'self-service': {
    title: 'سلف‌سرویس کارمند و درخواست‌های HR (Self-Service)',
    subtitle:
      'دسترسی ایزوله صرفاً بر اساس اتصال صریح کاربر به پرونده کارمند، مانده دفترکل، درخواست‌های HR و تاریخچه تأییدها.',
    path: '/hrm/self-service',
  },
  reports: {
    title: 'گزارش‌ها و شاخص‌های ۱۸گانه HR (Reports)',
    subtitle:
      'شاخص‌های استخراج‌شده دقیق از داده‌های ثبت‌شده بدون اعداد ساختگی و با اعمال مرزهای صریح وضعیت‌ها.',
    path: '/hrm/reports',
  },
  admin: {
    title: 'تنظیمات، مجوزها و مدیریت داده HR (Administration)',
    subtitle:
      'پیکربندی کد پرسنلی، فیلدهای سفارشی، شبیه‌ساز تفکیک دسترسی محرمانه HR، همگام‌سازی غیرمخرب اسکیما، پشتیبان‌گیری و تاریخچه ممیزی.',
    path: '/hrm/admin',
  },
};

export const HrmModulePage: React.FC<{ section?: HrmSectionId }> = ({ section = 'overview' }) => {
  const navigate = useNavigate();
  const v2 = useHrmV2();
  const meta = SECTION_META[section];

  return (
    <div className="space-y-5">
      <PageHeader
        title={meta.title}
        subtitle={meta.subtitle}
        meta={`فضای کاری ایزوله: ${v2.hrm.activeWorkspace.name} · ${toPersianDigits(v2.reports.activeHeadcount)} کارمند فعال · اسکیما نسخه ${toPersianDigits(v2.schemaVersion)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {v2.hrm.selfServiceEmployee && (
              <OceanStatusBadge
                tone="success"
                label={`سلف‌سرویس: ${v2.hrm.selfServiceEmployee.employeeCode}`}
              />
            )}
            <OceanButton
              size="sm"
              variant="secondary"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={v2.exportHrmV2BackupJson}
            >
              پشتیبان نمایشی JSON
            </OceanButton>
            <OceanButton
              variant="primary"
              icon={<UserPlus className="w-4 h-4" />}
              onClick={() => navigate('/hrm/employees/new')}
            >
              ثبت کارمند جدید
            </OceanButton>
          </div>
        }
        tabs={
          <div className="overflow-x-auto pb-0.5">
            <OceanSegmentedTabs
              activeId={section}
              onChange={(id) => {
                const target = SECTION_META[id as HrmSectionId]?.path;
                if (target) navigate(target);
              }}
              tabs={[
                { id: 'overview', label: 'نمای کلی' },
                { id: 'employees', label: 'کارکنان', count: v2.hrm.employees.length },
                { id: 'organization', label: 'ساختار و سمت‌ها', count: v2.hrm.departments.length },
                { id: 'recruitment', label: 'جذب و پیشنهادها', count: v2.offers.length },
                { id: 'lifecycle', label: 'آغاز و خاتمه', count: v2.hrm.onboardingProcesses.length },
                { id: 'contracts', label: 'قراردادها', count: v2.hrm.contracts.length },
                { id: 'attendance', label: 'حضور و شیفت', count: v2.hrm.attendanceRecords.length },
                { id: 'leave', label: 'دفترکل مرخصی', count: v2.hrm.leaveRequests.length },
                { id: 'performance', label: 'عملکرد', count: v2.hrm.performanceReviews.length },
                { id: 'training', label: 'آموزش و مهارت', count: v2.skillGaps.length },
                { id: 'self-service', label: 'سلف‌سرویس', count: v2.hrm.hrRequests.length },
                { id: 'reports', label: 'گزارش‌ها' },
                { id: 'admin', label: 'مدیریت HR' },
              ]}
            />
          </div>
        }
      />

      {section === 'overview' && <HrmOverviewSection v2={v2} />}
      {section === 'employees' && <HrmEmployeesSection v2={v2} />}
      {section === 'organization' && <HrmOrganizationSection v2={v2} />}
      {section === 'recruitment' && <HrmRecruitmentSection v2={v2} />}
      {section === 'lifecycle' && <HrmLifecycleSection v2={v2} />}
      {section === 'contracts' && <HrmContractsSection v2={v2} />}
      {section === 'attendance' && <HrmAttendanceSection v2={v2} />}
      {section === 'leave' && <HrmLeaveSection v2={v2} />}
      {section === 'performance' && <HrmPerformanceSection v2={v2} />}
      {section === 'training' && <HrmTrainingSkillsSection v2={v2} />}
      {section === 'self-service' && <HrmSelfServiceSection v2={v2} />}
      {section === 'reports' && <HrmReportsSection v2={v2} />}
      {section === 'admin' && <HrmAdminSection v2={v2} />}
    </div>
  );
};
