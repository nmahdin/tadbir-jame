import React, { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CalendarClock, Kanban } from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { useTadbir } from '../../../core/context/TadbirContext';
import { resolveActiveModuleShell } from '../../../core/navigation/moduleShellRegistry';
import { EngagementToolbar } from '../../engagement/components/EngagementToolbar';
import { OceanButton, OceanSegmentedTabs, PageSurface } from '../../../shared/ocean-ui/OceanPrimitives';
import { useCrmV2 } from '../v2/useCrmV2';
import {
  CrmCustomersSection,
  CrmOverviewSection,
} from '../v2/components/CrmOverviewAndCustomersSection';
import {
  CrmLeadsSection,
  CrmOpportunitiesSection,
  CrmProposalsSection,
} from '../v2/components/CrmLeadsAndSalesSection';
import {
  CrmActivitiesSection,
  CrmMarketingSection,
  CrmServiceCasesSection,
} from '../v2/components/CrmActivitiesMarketingCasesSection';
import {
  CrmAdminSection,
  CrmReportsSection,
} from '../v2/components/CrmReportsAndAdminSection';

export type CrmSectionId =
  | 'overview'
  | 'customers'
  | 'leads'
  | 'opportunities'
  | 'proposals'
  | 'activities'
  | 'marketing'
  | 'service-cases'
  | 'reports'
  | 'admin';

const SECTION_META: Record<
  CrmSectionId,
  { path: string; title: string; subtitle: string; label: string }
> = {
  overview: {
    path: '/crm',
    label: 'نمای کلی و کارتابل من',
    title: 'نمای کلی ارتباط با مشتریان',
    subtitle:
      'کارتابل روزانه، پیگیری‌های امروز، خلاصه پایپ‌لاین، اهداف فروش و موارد نیازمند توجه فضای کاری.',
  },
  customers: {
    path: '/crm/customers',
    label: 'مخاطبان و شرکت‌ها',
    title: 'مخاطبان و شرکت‌ها',
    subtitle:
      'مدیریت پرونده‌های ۳۶۰ مخاطبان و حساب‌های شرکتی، راه‌های ارتباطی، روابط سازمانی، گروه‌ها و ادغام موارد تکراری.',
  },
  leads: {
    path: '/crm/leads',
    label: 'سرنخ‌ها و صلاحیت‌سنجی',
    title: 'سرنخ‌ها و صلاحیت‌سنجی',
    subtitle:
      'مدیریت صف سرنخ‌ها، تخصیص مسئول، ارزیابی صلاحیت‌سنجی، تبدیل به فرصت و مدیریت منابع جذب.',
  },
  opportunities: {
    path: '/crm/opportunities',
    label: 'فرصت‌ها و پایپ‌لاین',
    title: 'فرصت‌ها و پایپ‌لاین فروش',
    subtitle:
      'مدیریت پایپ‌لاین‌ها و مراحل فروش، برد کانبان فرصت‌ها، ذی‌نفعان معامله و پیگیری نتیجه معاملات.',
  },
  proposals: {
    path: '/crm/proposals',
    label: 'پیشنهادهای فروش',
    title: 'پیشنهادهای فروش',
    subtitle:
      'تنظیم پیشنهادهای فروش چندردیفی، مدیریت نسخه‌های بازنگری، تأیید تجاری و ارسال درخواست فاکتور به بخش مالی.',
  },
  activities: {
    path: '/crm/activities',
    label: 'فعالیت‌ها و ارتباطات',
    title: 'فعالیت‌ها و ارتباطات',
    subtitle:
      'مدیریت تماس‌ها، جلسات، پیگیری‌های معوق و زمان‌بندی‌شده به همراه تاریخچه ارتباطات مشتریان.',
  },
  marketing: {
    path: '/crm/marketing',
    label: 'بازاریابی و جذب',
    title: 'بازاریابی و جذب مخاطب',
    subtitle:
      'همگام‌سازی مخاطبان با کمپین‌ها، فرم‌ها، ثبت‌نام‌ها، رویدادها و سگمنت‌بندی پویا و ایستا.',
  },
  'service-cases': {
    path: '/crm/service-cases',
    label: 'خدمات مشتری',
    title: 'پرونده‌های خدمات مشتری',
    subtitle:
      'ثبت و پیگیری درخواست‌ها، شکایات و خدمات پس از فروش مشتریان در بستر فضای کاری.',
  },
  reports: {
    path: '/crm/reports',
    label: 'گزارش‌ها و اهداف',
    title: 'گزارش‌ها و اهداف فروش',
    subtitle:
      'تحلیل قیف تبدیل، چرخه فروش، عملکرد تیم، تحقق اهداف و مقایسه با درآمد وصول‌شده مالی.',
  },
  admin: {
    path: '/crm/admin',
    label: 'تنظیمات و ممیزی',
    title: 'تنظیمات و ممیزی ارتباط با مشتریان',
    subtitle:
      'پیکربندی قواعد تخصیص، معیارهای صلاحیت‌سنجی، فیلدهای سفارشی، مجوزهای محلی، ورود و برون‌ریزی و گزارش مهاجرت.',
  },
};

export const CrmModulePage: React.FC<{ section?: CrmSectionId }> = ({ section = 'overview' }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { activeWorkspace, registeredModules } = useTadbir();
  const v2 = useCrmV2();
  const meta = SECTION_META[section] ?? SECTION_META.overview;

  // Detect whether Level 3 ModuleLocalSidebar is active for CRM.
  // When active, the local sidebar is the primary navigation; suppress the duplicate
  // 10-section horizontal tab bar while keeping it as an accessible fallback otherwise.
  const isLocalShellActive = useMemo(
    () =>
      resolveActiveModuleShell({
        pathname: location.pathname,
        activeWorkspace,
        registeredModules,
      })?.moduleKey === 'crm',
    [location.pathname, activeWorkspace, registeredModules]
  );

  const handleNavigateSection = (nextSection: string) => {
    const target = SECTION_META[nextSection as CrmSectionId];
    if (target) navigate(target.path);
  };

  const eyebrow =
    section === 'admin'
      ? `فضای کاری فعال: ${v2.crm.activeWorkspace.name} · تنظیمات فنی (Schema v${v2.schemaVersion})`
      : `فضای کاری فعال: ${v2.crm.activeWorkspace.name} · ارتباط با مشتریان`;

  const headerActions =
    section === 'overview' ? (
      <OceanButton size="sm" variant="primary" onClick={() => navigate('/crm/activities')}>
        <CalendarClock className="w-3.5 h-3.5" />
        <span>پیگیری‌ها و فعالیت‌ها</span>
      </OceanButton>
    ) : !isLocalShellActive && section !== 'opportunities' ? (
      <OceanButton size="sm" variant="primary" onClick={() => navigate('/crm/opportunities')}>
        <Kanban className="w-3.5 h-3.5" />
        <span>پایپ‌لاین فروش</span>
      </OceanButton>
    ) : undefined;

  return (
    <PageSurface className="space-y-5">
      <PageHeader
        eyebrow={eyebrow}
        title={meta.title}
        subtitle={meta.subtitle}
        actions={headerActions}
      />

      <EngagementToolbar moduleLabel="ارتباط با مشتریان" />

      {/* Fallback 10-Section Navigation Bar — rendered ONLY when CRM ModuleLocalSidebar is NOT active */}
      {!isLocalShellActive && (
        <OceanSegmentedTabs
          activeId={section}
          onChange={handleNavigateSection}
          ariaLabel="بخش‌های ارتباط با مشتریان"
          tabs={[
            { id: 'overview', label: 'نمای کلی' },
            { id: 'customers', label: 'مخاطبان و شرکت‌ها', count: v2.crm.wsActiveContacts.length },
            { id: 'leads', label: 'سرنخ‌ها', count: v2.crm.wsLeads.length },
            { id: 'opportunities', label: 'پایپ‌لاین', count: v2.crm.wsOpportunities.length },
            { id: 'proposals', label: 'پیشنهادها', count: v2.proposals.length },
            { id: 'activities', label: 'فعالیت‌ها', count: v2.crm.wsCrmActivities.length },
            { id: 'marketing', label: 'بازاریابی' },
            { id: 'service-cases', label: 'خدمات مشتری', count: v2.serviceCases.length },
            { id: 'reports', label: 'گزارش‌ها' },
            { id: 'admin', label: 'تنظیمات و ممیزی' },
          ]}
        />
      )}

      {section === 'overview' && (
        <CrmOverviewSection v2={v2} onNavigateSection={handleNavigateSection} />
      )}
      {section === 'customers' && <CrmCustomersSection v2={v2} />}
      {section === 'leads' && <CrmLeadsSection v2={v2} />}
      {section === 'opportunities' && (
        <CrmOpportunitiesSection v2={v2} onNavigateSection={handleNavigateSection} />
      )}
      {section === 'proposals' && <CrmProposalsSection v2={v2} />}
      {section === 'activities' && <CrmActivitiesSection v2={v2} />}
      {section === 'marketing' && <CrmMarketingSection v2={v2} />}
      {section === 'service-cases' && <CrmServiceCasesSection v2={v2} />}
      {section === 'reports' && <CrmReportsSection v2={v2} />}
      {section === 'admin' && <CrmAdminSection v2={v2} />}
    </PageSurface>
  );
};
