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
    label: 'نمای کلی و کارتابل فروش',
    title: 'نمای کلی و کارتابل فروش',
    subtitle:
      'کارتابل روزانه، پیگیری‌های امروز، خلاصه جریان فروش، اهداف و موارد نیازمند توجه فضای کاری.',
  },
  customers: {
    path: '/crm/customers',
    label: 'مخاطبان و شرکت‌ها',
    title: 'مخاطبان و شرکت‌ها',
    subtitle:
      'مدیریت پرونده‌های جامع مخاطبان و حساب‌های شرکتی، راه‌های ارتباطی، روابط سازمانی، گروه‌ها و ادغام موارد تکراری.',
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
    label: 'فرصت‌ها و جریان فروش',
    title: 'فرصت‌ها و جریان فروش',
    subtitle:
      'مدیریت جریان‌های فروش و مراحل معامله، نمای ستونی فرصت‌ها، ذی‌نفعان معامله و پیگیری نتیجه معاملات.',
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
    label: 'فعالیت‌ها و پیگیری‌ها',
    title: 'فعالیت‌ها و پیگیری‌ها',
    subtitle:
      'مدیریت تماس‌ها، جلسات، پیگیری‌های معوق و زمان‌بندی‌شده به همراه تاریخچه ارتباطات مشتریان.',
  },
  marketing: {
    path: '/crm/marketing',
    label: 'بازاریابی و دسته‌بندی مخاطبان',
    title: 'بازاریابی و دسته‌بندی مخاطبان',
    subtitle:
      'همگام‌سازی مخاطبان با کمپین‌ها، فرم‌ها، ثبت‌نام‌ها، رویدادها و دسته‌بندی پویا و ایستا.',
  },
  'service-cases': {
    path: '/crm/service-cases',
    label: 'پرونده‌های خدمات مشتری',
    title: 'پرونده‌های خدمات مشتری',
    subtitle:
      'ثبت و پیگیری درخواست‌ها، شکایات و خدمات پس از فروش مشتریان در بستر فضای کاری.',
  },
  reports: {
    path: '/crm/reports',
    label: 'گزارش‌ها و اهداف فروش',
    title: 'گزارش‌ها و اهداف فروش',
    subtitle:
      'تحلیل قیف تبدیل، چرخه فروش، عملکرد تیم، تحقق اهداف و مقایسه با درآمد وصول‌شده مالی.',
  },
  admin: {
    path: '/crm/admin',
    label: 'تنظیمات و قواعد ارتباط با مشتریان',
    title: 'تنظیمات و قواعد ارتباط با مشتریان',
    subtitle:
      'پیکربندی قواعد تخصیص، معیارهای صلاحیت‌سنجی، فیلدهای سفارشی، مجوزهای محلی، ورود و برون‌ریزی و گزارش انتقال داده.',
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
      ? `فضای کاری فعال: ${v2.crm.activeWorkspace.name} · تنظیمات ارتباط با مشتریان`
      : `فضای کاری فعال: ${v2.crm.activeWorkspace.name} · ارتباط با مشتریان`;

  const headerActions =
    section === 'overview' ? (
      <OceanButton size="sm" variant="primary" onClick={() => navigate('/crm/activities')}>
        <CalendarClock className="w-3.5 h-3.5" />
        <span>فعالیت‌ها و پیگیری‌ها</span>
      </OceanButton>
    ) : !isLocalShellActive && section !== 'opportunities' ? (
      <OceanButton size="sm" variant="primary" onClick={() => navigate('/crm/opportunities')}>
        <Kanban className="w-3.5 h-3.5" />
        <span>فرصت‌ها و جریان فروش</span>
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
            { id: 'overview', label: 'نمای کلی و کارتابل فروش' },
            { id: 'customers', label: 'مخاطبان و شرکت‌ها', count: v2.crm.wsActiveContacts.length },
            { id: 'leads', label: 'سرنخ‌ها و صلاحیت‌سنجی', count: v2.crm.wsLeads.length },
            { id: 'opportunities', label: 'فرصت‌ها و جریان فروش', count: v2.crm.wsOpportunities.length },
            { id: 'proposals', label: 'پیشنهادهای فروش', count: v2.proposals.length },
            { id: 'activities', label: 'فعالیت‌ها و پیگیری‌ها', count: v2.crm.wsCrmActivities.length },
            { id: 'marketing', label: 'بازاریابی و دسته‌بندی مخاطبان' },
            { id: 'service-cases', label: 'پرونده‌های خدمات مشتری', count: v2.serviceCases.length },
            { id: 'reports', label: 'گزارش‌ها و اهداف فروش' },
            { id: 'admin', label: 'تنظیمات و قواعد ارتباط با مشتریان' },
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
