import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Kanban,
  LayoutDashboard,
  Users,
} from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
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
    title: 'مدیریت ارتباط با مشتریان (CRM 2.0) — نمای کلی',
    subtitle:
      'مرکز عملیات فروش و ارتباط با مشتریان: کارتابل من، پیگیری‌های امروز، فعالیت‌های معوق، خلاصه پایپ‌لاین، اهداف فروش و هشدارهای فوری فضای کاری.',
  },
  customers: {
    path: '/crm/customers',
    label: 'مخاطبان و شرکت‌ها',
    title: 'مخاطبان، شرکت‌ها، روابط و ادغام (CRM 2.0)',
    subtitle:
      'مدیریت جامع پرونده‌های ۳۶۰ مخاطبان و حساب‌های شرکتی، راه‌های ارتباطی استاندارد، روابط چندشرکتی و سلسله‌مراتبی، گروه‌ها، دسته‌بندی‌ها و ادغام ایمن تکراری‌ها.',
  },
  leads: {
    path: '/crm/leads',
    label: 'سرنخ‌ها و صلاحیت‌سنجی',
    title: 'مدیریت سرنخ‌ها و موتور صلاحیت‌سنجی وزنی',
    subtitle:
      'مدیریت صف‌های سرنخ، تخصیص هوشمند با حفظ قفل مالک دستی، ارزیابی صلاحیت‌سنجی وزنی قابل پیکربندی، تبدیل صریح به فرصت و کاتالوگ منابع سرنخ.',
  },
  opportunities: {
    path: '/crm/opportunities',
    label: 'فرصت‌ها و پایپ‌لاین',
    title: 'پایپ‌لاین‌ها، مراحل و اتاق معاملات (Opportunities)',
    subtitle:
      'مدیریت چندپایپ‌لاین، بازچینی و حذف امن مراحل با حفظ تاریخچه، برد کانبان فرصت‌ها، ذی‌نفعان معامله، دلایل شکست و بازگشایی کنترل‌شده.',
  },
  proposals: {
    path: '/crm/proposals',
    label: 'پیشنهادهای فروش',
    title: 'پیشنهادهای فروش، نسخه‌های بازنگری و اسنپ‌شات تجاری',
    subtitle:
      'ساخت پیشنهادهای فروش چندردیفی با محاسبات قطعی تومان، اسنپ‌شات قفل‌شده پس از تأیید، بازنگری نسخه‌ای (Revision N+1) و درخواست صریح فاکتور مالی.',
  },
  activities: {
    path: '/crm/activities',
    label: 'فعالیت‌ها و ارتباطات',
    title: 'فعالیت‌های مشتری، پیگیری‌ها، گزارش ارتباطات و یادداشت‌ها',
    subtitle:
      'مدیریت تماس‌ها، جلسات، پیگیری‌های معوق و مسدود، زمان‌بندی مجدد، ساخت پیگیری بعدی و تاریخچه شفاف ارتباطات دستی و برنامه‌ریزی‌شده.',
  },
  marketing: {
    path: '/crm/marketing',
    label: 'بازاریابی و جذب',
    title: 'بازاریابی، فرم‌ها، کمپین‌ها و سگمنت‌های مخاطبان',
    subtitle:
      'اتصال یکپارچه به ماژول‌های کمپین، فرم‌ساز، ثبت‌نام، رویداد و نظرسنجی با حفظ حریم نظرسنجی‌های ناشناس و سگمنت‌بندی پویا و ایستا.',
  },
  'service-cases': {
    path: '/crm/service-cases',
    label: 'خدمات مشتری',
    title: 'پرونده‌های خدمات مشتری در بستر CRM (Service Cases)',
    subtitle:
      'ثبت و پیگیری درخواست‌ها، شکایات و پشتیبانی راه‌اندازی مشتریان با ثبت یادداشت‌های داخلی و پیگیری مشتری (مستقل از پشتیبانی پلتفرم تدبیر).',
  },
  reports: {
    path: '/crm/reports',
    label: 'گزارش‌ها و اهداف',
    title: 'گزارش‌های جامع ۱۹گانه CRM، پیش‌بینی فروش و اهداف',
    subtitle:
      'تحلیل قیف تبدیل، عمر مراحل، چرخه فروش، عملکرد کارشناسان، تحقق اهداف و مقایسه شفاف با درآمد و وصول واقعی ماژول مالی.',
  },
  admin: {
    path: '/crm/admin',
    label: 'تنظیمات و ممیزی',
    title: 'تنظیمات حاکمیتی CRM، قواعد، مجوزها و گزارش مهاجرت v9',
    subtitle:
      'پیکربندی قواعد تخصیص، معیارهای صلاحیت‌سنجی، فیلدهای سفارشی، ماتریس دسترسی محلی، ورود/برون‌ریزی امن و گزارش مهاجرت غیرتخریبی.',
  },
};

export const CrmModulePage: React.FC<{ section?: CrmSectionId }> = ({ section = 'overview' }) => {
  const navigate = useNavigate();
  const v2 = useCrmV2();
  const meta = SECTION_META[section] ?? SECTION_META.overview;

  const handleNavigateSection = (nextSection: string) => {
    const target = SECTION_META[nextSection as CrmSectionId];
    if (target) navigate(target.path);
  };

  return (
    <PageSurface className="space-y-5">
      <PageHeader
        eyebrow={`فضای کاری فعال: ${v2.crm.activeWorkspace.name} · CRM 2.0 (Schema v${v2.schemaVersion})`}
        title={meta.title}
        subtitle={meta.subtitle}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {section !== 'overview' && (
              <OceanButton size="sm" variant="secondary" onClick={() => navigate('/crm')}>
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>نمای کلی CRM</span>
              </OceanButton>
            )}
            {section !== 'customers' && (
              <OceanButton size="sm" variant="secondary" onClick={() => navigate('/crm/customers')}>
                <Users className="w-3.5 h-3.5" />
                <span>مخاطبان و شرکت‌ها</span>
              </OceanButton>
            )}
            {section !== 'opportunities' && (
              <OceanButton size="sm" variant="primary" onClick={() => navigate('/crm/opportunities')}>
                <Kanban className="w-3.5 h-3.5" />
                <span>پایپ‌لاین فروش</span>
              </OceanButton>
            )}
          </div>
        }
      />

      <EngagementToolbar moduleLabel="ارتباط با مشتریان (CRM 2.0)" />

      {/* Specialist 10-Section Navigation Bar Synced with Router */}
      <OceanSegmentedTabs
        activeId={section}
        onChange={handleNavigateSection}
        ariaLabel="بخش‌های تخصصی CRM 2.0"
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
