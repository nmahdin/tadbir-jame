import React, { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Plus, UserPlus } from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { useTadbir } from '../../../core/context/TadbirContext';
import { resolveActiveModuleShell } from '../../../core/navigation/moduleShellRegistry';
import {
  OceanButton,
  OceanSegmentedTabs,
  OceanStatusBadge,
  PageSurface,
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
    title: 'نمای کلی منابع انسانی',
    subtitle:
      'پایش جمعیت فعال، وضعیت جذب و استخدام، حضور و غیاب، مانده مرخصی و قراردادهای نزدیک به انقضا.',
    path: '/hrm',
  },
  employees: {
    title: 'کارکنان و پرونده‌ها',
    subtitle:
      'مدیریت پرونده پرسنلی، جستجو و فیلتر وضعیت کارکنان، تشخیص تکراری، دوره‌های همکاری و درون‌ریزی گروهی.',
    path: '/hrm/employees',
  },
  organization: {
    title: 'ساختار سازمانی و سمت‌ها',
    subtitle:
      'درخت واحدهای سازمانی، واحدهای عملیاتی، رده‌های شغلی، تاریخچه انتصاب سمت و سلسله‌مراتب گزارش‌دهی.',
    path: '/hrm/organization',
  },
  recruitment: {
    title: 'جذب و استخدام',
    subtitle:
      'موقعیت‌های باز، قیف جذب قابل پیکربندی، زمان‌بندی مصاحبه و ارزیابی، پیشنهاد همکاری و تبدیل به پرونده کارمند.',
    path: '/hrm/recruitment',
  },
  lifecycle: {
    title: 'آغاز و خاتمه همکاری',
    subtitle:
      'چک‌لیست آغاز همکاری با کنترل ترتیب گام‌ها، پیگیری تحویل تجهیزات و ثبت فرآیند خروج با حفظ کامل سوابق.',
    path: '/hrm/lifecycle',
  },
  contracts: {
    title: 'قراردادها و سوابق',
    subtitle:
      'مدیریت قراردادهای همکاری، جلوگیری از تداخل بازه زمانی، ثبت نسخه‌های قفل‌شده و هشدار انقضای ۳۰ تا ۹۰ روزه.',
    path: '/hrm/contracts',
  },
  attendance: {
    title: 'حضور، شیفت و کارکرد',
    subtitle:
      'تقویم کاری، تعریف شیفت‌های روزانه و شبانه، محاسبه اضافه‌کاری، درخواست اصلاح تردد و تایم‌شیت دوره‌ای.',
    path: '/hrm/attendance',
  },
  leave: {
    title: 'مرخصی و مانده استحقاقی',
    subtitle:
      'دفترکل مانده مرخصی کارکنان شامل استحقاق دوره‌ای، کسر تأییدشده، تعدیل و محاسبه خودکار روزهای تعطیل.',
    path: '/hrm/leave',
  },
  performance: {
    title: 'عملکرد، اهداف و توسعه',
    subtitle:
      'الگوهای ارزیابی عملکرد، ثبت بازخورد همکاران، هدف‌گذاری دوره‌ای و برنامه‌های توسعه فردی.',
    path: '/hrm/performance',
  },
  training: {
    title: 'آموزش و مهارت‌ها',
    subtitle:
      'تحلیل شکاف مهارتی سمت‌های شغلی، تأیید رسمی مهارت‌ها، دوره‌های آموزشی و پیگیری اعتبار گواهی‌نامه‌ها.',
    path: '/hrm/training',
  },
  'self-service': {
    title: 'سلف‌سرویس کارکنان',
    subtitle:
      'مشاهده مانده مرخصی، ثبت درخواست‌های اداری و پیگیری تاریخچه تأییدها برای پرونده متصل به کاربر.',
    path: '/hrm/self-service',
  },
  reports: {
    title: 'گزارش‌های منابع انسانی',
    subtitle:
      'شاخص‌های تحلیلی استخراج‌شده از داده‌های ثبت‌شده منابع انسانی در سطح فضای کاری فعال.',
    path: '/hrm/reports',
  },
  admin: {
    title: 'تنظیمات منابع انسانی',
    subtitle:
      'پیکربندی کد پرسنلی، فیلدهای سفارشی، سطوح دسترسی محرمانه منابع انسانی، پشتیبان‌گیری و گزارش ممیزی.',
    path: '/hrm/admin',
  },
};

export const HrmModulePage: React.FC<{ section?: HrmSectionId }> = ({ section = 'overview' }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { activeWorkspace, registeredModules } = useTadbir();
  const v2 = useHrmV2();
  const meta = SECTION_META[section];

  // Suppress duplicate 13-item horizontal tabs when Level 3 ModuleLocalSidebar is active for HRM.
  const isLocalShellActive = useMemo(
    () =>
      resolveActiveModuleShell({
        pathname: location.pathname,
        activeWorkspace,
        registeredModules,
      })?.moduleKey === 'hrm',
    [location.pathname, activeWorkspace, registeredModules]
  );

  return (
    <PageSurface className="space-y-5">
      <PageHeader
        eyebrow={`فضای کاری فعال: ${v2.hrm.activeWorkspace.name} · منابع انسانی`}
        title={meta.title}
        subtitle={meta.subtitle}
        meta={`${toPersianDigits(v2.reports.activeHeadcount)} کارمند فعال در این فضای کاری`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {v2.hrm.selfServiceEmployee && section === 'self-service' && (
              <OceanStatusBadge
                tone="success"
                label={`کد پرسنلی: ${v2.hrm.selfServiceEmployee.employeeCode}`}
              />
            )}
            {(section === 'overview' || section === 'employees') && (
              <OceanButton
                size="sm"
                variant="primary"
                icon={<UserPlus className="w-4 h-4" />}
                onClick={() => navigate('/hrm/employees/new')}
              >
                ثبت کارمند جدید
              </OceanButton>
            )}
            {section === 'contracts' && (
              <OceanButton
                size="sm"
                variant="primary"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => navigate('/hrm/contracts/new')}
              >
                ایجاد قرارداد جدید
              </OceanButton>
            )}
            {section === 'recruitment' && (
              <OceanButton
                size="sm"
                variant="primary"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => navigate('/hrm/recruitment/new')}
              >
                ایجاد آگهی شغلی جدید
              </OceanButton>
            )}
            {section === 'performance' && (
              <OceanButton
                size="sm"
                variant="primary"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => navigate('/hrm/performance/new')}
              >
                ثبت ارزیابی عملکرد جدید
              </OceanButton>
            )}
          </div>
        }
        tabs={
          !isLocalShellActive ? (
            <div className="overflow-x-auto pb-0.5">
              <OceanSegmentedTabs
                activeId={section}
                onChange={(id) => {
                  const target = SECTION_META[id as HrmSectionId]?.path;
                  if (target) navigate(target);
                }}
                ariaLabel="بخش‌های منابع انسانی"
                tabs={[
                  { id: 'overview', label: 'نمای کلی' },
                  { id: 'employees', label: 'کارکنان', count: v2.hrm.employees.length },
                  { id: 'organization', label: 'ساختار و سمت‌ها', count: v2.hrm.departments.length },
                  { id: 'recruitment', label: 'جذب و استخدام', count: v2.offers.length },
                  { id: 'lifecycle', label: 'آغاز و خاتمه', count: v2.hrm.onboardingProcesses.length },
                  { id: 'contracts', label: 'قراردادها', count: v2.hrm.contracts.length },
                  { id: 'attendance', label: 'حضور و شیفت', count: v2.hrm.attendanceRecords.length },
                  { id: 'leave', label: 'مرخصی', count: v2.hrm.leaveRequests.length },
                  { id: 'performance', label: 'عملکرد', count: v2.hrm.performanceReviews.length },
                  { id: 'training', label: 'آموزش و مهارت', count: v2.skillGaps.length },
                  { id: 'self-service', label: 'سلف‌سرویس', count: v2.hrm.hrRequests.length },
                  { id: 'reports', label: 'گزارش‌ها' },
                  { id: 'admin', label: 'تنظیمات' },
                ]}
              />
            </div>
          ) : undefined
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
    </PageSurface>
  );
};
