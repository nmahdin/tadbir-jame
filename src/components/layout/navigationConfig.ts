import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  CalendarDays,
  ClipboardList,
  CreditCard,
  FileImage,
  FileText,
  Flame,
  FolderCog,
  FolderKanban,
  GitBranch,
  Handshake,
  Inbox,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  MessageSquare,
  Package,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Target,
  UserCog,
  Users,
  Video,
  Wallet,
  Warehouse,
} from 'lucide-react';
import { REGISTERED_MODULES_CATALOG } from '../../core/api/devFixtureAdapter';
import { resolveContextualBreadcrumbs } from '../../core/navigation/navigationRegistry';

export interface NavItem {
  label: string;
  to: string;
  end?: boolean;
}

export interface NavGroup {
  id: string;
  label: string;
  section: 'workspace_env' | 'commerce_erp' | 'accounts_orgs' | 'platform_core';
  icon: LucideIcon;
  defaultPath: string;
  items: NavItem[];
}

export const SIDEBAR_SECTION_LABELS: Record<NavGroup['section'], string> = {
  workspace_env: 'فضای کاری و ماژول‌ها',
  commerce_erp: 'فروش، بازرگانی و عملیات',
  accounts_orgs: 'حساب‌ها، سازمان‌ها و اشتراک',
  platform_core: 'کنسول مدیریت پلتفرم',
};

export function buildSidebarGroups(
  activeWorkspaceId: string,
  activeOrganizationId: string
): NavGroup[] {
  return [
    // 1. Workspace & Engagement Modules
    {
      id: 'workspace_hub',
      label: 'مرکز حساب و فضاها',
      section: 'workspace_env',
      icon: LayoutGrid,
      defaultPath: '/',
      items: [{ label: 'مرکز حساب و فضاها', to: '/', end: true }],
    },
    {
      id: 'workspaces_account',
      label: 'فضاهای کاری من',
      section: 'workspace_env',
      icon: Layers,
      defaultPath: '/workspaces',
      items: [
        { label: 'فهرست همه فضاهای کاری', to: '/workspaces', end: true },
        { label: 'کنسول و ماژول‌های فضای فعال', to: `/workspaces/${activeWorkspaceId}`, end: true },
        { label: 'داشبورد حساب شخصی', to: '/personal', end: true },
      ],
    },
    {
      id: 'projects_module',
      label: 'پروژه‌ها و وظایف (PM)',
      section: 'workspace_env',
      icon: FolderKanban,
      defaultPath: '/projects',
      items: [
        { label: 'پورتفولیو و نمای کلی پروژه‌ها', to: '/projects', end: true },
        { label: 'فهرست پروژه‌ها و الگوها', to: '/projects/list', end: true },
        { label: 'کارتابل جامع وظایف (Tasks)', to: '/tasks', end: true },
        { label: 'برنامه‌ریزی، گانت و مسیر بحرانی', to: '/projects/planning', end: true },
        { label: 'منابع، ظرفیت و بار کاری', to: '/projects/resources', end: true },
        { label: 'کنترل مالی و تدارکات پروژه‌ها', to: '/projects/financials', end: true },
        { label: 'ریسک‌ها، موانع و تغییرات (CR)', to: '/projects/risks', end: true },
        { label: 'گزارش‌ها و پیش‌بینی تحویل', to: '/projects/reports', end: true },
        { label: 'تنظیمات و الگوهای PM', to: '/projects/admin', end: true },
      ],
    },
    {
      id: 'calendar_module',
      label: 'تقویم و رزرواسیون (Calendar)',
      section: 'workspace_env',
      icon: CalendarDays,
      defaultPath: '/calendar',
      items: [
        { label: 'نمای اصلی تقویم و رویدادها', to: '/calendar', end: true },
        { label: 'تقویم‌ها و استثنای تکرارها', to: '/calendar/calendars', end: true },
        { label: 'برنامه‌ریزی تیم و تداخل', to: '/calendar/team', end: true },
        { label: 'اتاق‌ها و رزرو منابع', to: '/calendar/resources', end: true },
        { label: 'تحلیل زمان و اشغال منابع', to: '/calendar/reports', end: true },
        { label: 'تنظیمات، ICS و مهاجرت v11', to: '/calendar/admin', end: true },
      ],
    },
    {
      id: 'meetings_module',
      label: 'جلسات و مصوبات (Meetings)',
      section: 'workspace_env',
      icon: Video,
      defaultPath: '/meetings',
      items: [
        { label: 'میز کار تخصصی جلسات', to: '/meetings', end: true },
        { label: 'فهرست جلسات و سری‌ها', to: '/meetings/list', end: true },
        { label: 'دفتر مصوبات و اقدامات پیگیری', to: '/meetings/decisions', end: true },
        { label: 'گزارش اثربخشی جلسات', to: '/meetings/reports', end: true },
        { label: 'انواع، حدنصاب و الگوها', to: '/meetings/admin', end: true },
      ],
    },
    {
      id: 'goals_module',
      label: 'اهداف و OKR (Goals)',
      section: 'workspace_env',
      icon: Target,
      defaultPath: '/goals',
      items: [
        { label: 'نمای کلی اهداف و OKR', to: '/goals', end: true },
        { label: 'برنامه‌ریزی، سلسله‌مراتب و الگوها', to: '/goals/planning', end: true },
        { label: 'چرخه‌های OKR و نتایج کلیدی', to: '/goals/okrs', end: true },
        { label: 'چک‌این، ابتکارات و بازبینی‌ها', to: '/goals/execution', end: true },
        { label: 'گزارش‌ها و تحلیل اهداف', to: '/goals/reports', end: true },
        { label: 'تنظیمات، پشتیبان و مهاجرت v12', to: '/goals/admin', end: true },
      ],
    },
    {
      id: 'habits_module',
      label: 'عادت‌ها و بهره‌وری (Habits)',
      section: 'workspace_env',
      icon: Flame,
      defaultPath: '/habits',
      items: [
        { label: 'میز امروز و ثبت عادت‌ها', to: '/habits', end: true },
        { label: 'فهرست، نسخه‌بندی برنامه و الگوها', to: '/habits/directory', end: true },
        { label: 'شبکه پیگیری، استثنا و ژورنال', to: '/habits/tracking', end: true },
        { label: 'روتین‌ها، دستاوردها و حریم خصوصی', to: '/habits/programs', end: true },
        { label: 'گزارش ثبات و رشته‌ها (Streaks)', to: '/habits/reports', end: true },
        { label: 'تنظیمات و ممیزی عادت‌ها', to: '/habits/admin', end: true },
      ],
    },
    {
      id: 'engagement_modules',
      label: 'فرم، رویداد و رقابت',
      section: 'workspace_env',
      icon: ClipboardList,
      defaultPath: '/forms',
      items: [
        { label: 'فرم‌ساز (Forms)', to: '/forms' },
        { label: 'ثبت‌نام‌ها، شرکت‌کنندگان و تیم‌ها', to: '/registrations' },
        { label: 'نظرسنجی و تحلیل آمار', to: '/surveys' },
        { label: 'مدیریت رویدادها', to: '/events' },
        { label: 'مدیریت مسابقات و داوری', to: '/competitions' },
        { label: 'مدیریت چالش‌ها و پیشرفت', to: '/challenges' },
        { label: 'مدیریت کمپین‌ها', to: '/campaigns' },
      ],
    },
    {
      id: 'crm_module',
      label: 'ارتباط با مشتریان (CRM)',
      section: 'workspace_env',
      icon: Handshake,
      defaultPath: '/crm',
      items: [
        { label: 'نمای کلی CRM و کارتابل من', to: '/crm', end: true },
        { label: 'مخاطبان، شرکت‌ها و ادغام', to: '/crm/customers', end: true },
        { label: 'سرنخ‌ها و صلاحیت‌سنجی وزنی', to: '/crm/leads', end: true },
        { label: 'پایپ‌لاین و فرصت‌های فروش', to: '/crm/opportunities', end: true },
        { label: 'پیشنهادهای فروش و بازنگری', to: '/crm/proposals', end: true },
        { label: 'فعالیت‌ها، پیگیری و ارتباطات', to: '/crm/activities', end: true },
        { label: 'بازاریابی، فرم‌ها و سگمنت‌ها', to: '/crm/marketing', end: true },
        { label: 'پرونده‌های خدمات مشتری', to: '/crm/service-cases', end: true },
        { label: 'گزارش‌های ۱۹گانه و اهداف فروش', to: '/crm/reports', end: true },
        { label: 'تنظیمات، قواعد و ممیزی CRM', to: '/crm/admin', end: true },
      ],
    },
    {
      id: 'hrm_module',
      label: 'منابع انسانی (HRM)',
      section: 'workspace_env',
      icon: Briefcase,
      defaultPath: '/hrm',
      items: [
        { label: 'نمای کلی منابع انسانی', to: '/hrm', end: true },
        { label: 'کارکنان و پرونده‌ها', to: '/hrm/employees', end: true },
        { label: 'ثبت کارمند جدید', to: '/hrm/employees/new', end: true },
        { label: 'ساختار سازمانی و سمت‌ها', to: '/hrm/organization', end: true },
        { label: 'جذب و استخدام (ATS)', to: '/hrm/recruitment', end: true },
        { label: 'آغاز و خاتمه همکاری', to: '/hrm/lifecycle', end: true },
        { label: 'قراردادها و اسنپ‌شات‌ها', to: '/hrm/contracts', end: true },
        { label: 'حضور، شیفت و تایم‌شیت', to: '/hrm/attendance', end: true },
        { label: 'مرخصی و دفترکل مانده', to: '/hrm/leave', end: true },
        { label: 'عملکرد، اهداف و توسعه', to: '/hrm/performance', end: true },
        { label: 'آموزش و شکاف مهارتی', to: '/hrm/training', end: true },
        { label: 'سلف‌سرویس و درخواست‌های HR', to: '/hrm/self-service', end: true },
        { label: 'گزارش‌های ۱۸گانه HR', to: '/hrm/reports', end: true },
        { label: 'تنظیمات و ممیزی HR', to: '/hrm/admin', end: true },
      ],
    },
    {
      id: 'workflows_module',
      label: 'گردش کار و تأییدها (Workflows)',
      section: 'workspace_env',
      icon: GitBranch,
      defaultPath: '/workflows',
      items: [
        { label: 'مرکز گردش کار و اجراها', to: '/workflows', end: true },
        { label: 'طراحی گردش کار جدید', to: '/workflows/new', end: true },
      ],
    },
    {
      id: 'chat_module',
      label: 'گفتگو و همکاری (Chat)',
      section: 'workspace_env',
      icon: MessageSquare,
      defaultPath: '/chat',
      items: [
        { label: 'میز کار گفتگوها و کانال‌ها', to: '/chat', end: true },
        { label: 'مدیریت کانال‌ها، اعضا و حاکمیت', to: '/chat/channels', end: true },
        { label: 'جستجوی مجاز و پیام‌های ذخیره‌شده', to: '/chat/search', end: true },
        { label: 'گزارش‌ها، نظارت و ممیزی چت', to: '/chat/admin', end: true },
      ],
    },
    {
      id: 'operational_records_module',
      label: 'سوابق عملیاتی (Records)',
      section: 'workspace_env',
      icon: FolderCog,
      defaultPath: '/operational-records',
      items: [
        { label: 'فهرست و داشبورد سوابق عملیاتی', to: '/operational-records', end: true },
        { label: 'دفاتر ثبت و استودیو اسکیما', to: '/operational-records/registries', end: true },
        { label: 'ورودی فرم‌ها، الگوها و تصاعد', to: '/operational-records/intake', end: true },
        { label: 'گزارش‌ها، وارد/خروجی و ممیزی', to: '/operational-records/reports', end: true },
      ],
    },
    {
      id: 'finance',
      label: 'مدیریت مالی و حسابداری (Finance)',
      section: 'workspace_env',
      icon: Wallet,
      defaultPath: '/finance',
      items: [
        { label: 'نمای کلی مالی (Overview)', to: '/finance', end: true },
        { label: 'حسابداری، اسناد و دفتر کل', to: '/finance/accounting' },
        { label: 'ثبت سند حسابداری جدید', to: '/finance/journals/new', end: true },
        { label: 'حساب‌های دریافتنی و فروش (AR)', to: '/finance/receivables' },
        { label: 'حساب‌های پرداختنی و خرید (AP)', to: '/finance/payables' },
        { label: 'خزانه‌داری، بانک و تطبیق', to: '/finance/treasury' },
        { label: 'درآمدها، هزینه‌ها و تکرارشونده', to: '/finance/income-expenses' },
        { label: 'بودجه، مراکز هزینه و پروژه‌ها', to: '/finance/budgets' },
        { label: 'گزارش‌های مالی رسمی', to: '/finance/reports' },
        { label: 'تنظیمات مالی، مالیات و ممیزی', to: '/finance/admin' },
        { label: 'تقویم سررسیدها و جریان نقد', to: '/finance/due-calendar' },
      ],
    },
    {
      id: 'notes_module',
      label: 'یادداشت و پایگاه دانش (Notes)',
      section: 'workspace_env',
      icon: BookOpen,
      defaultPath: '/notes',
      items: [
        { label: 'میز کار و ویرایشگر ساختاریافته', to: '/notes', end: true },
        { label: 'دفترچه‌ها و فضای دانش', to: '/notes/notebooks', end: true },
        { label: 'کشف، برچسب‌ها و گراف پیوند', to: '/notes/discovery', end: true },
        { label: 'الگوهای آماده یادداشت', to: '/notes/templates', end: true },
        { label: 'گزارش‌ها و سلامت دانش', to: '/notes/reports', end: true },
      ],
    },
    {
      id: 'dam_module',
      label: 'دارایی‌های دیجیتال (DAM)',
      section: 'workspace_env',
      icon: FileImage,
      defaultPath: '/dam',
      items: [
        { label: 'کتابخانه و متادیتای دارایی‌ها', to: '/dam', end: true },
        { label: 'پوشه‌ها، مجموعه‌ها و تاکسونومی', to: '/dam/organize', end: true },
        { label: 'حقوق استفاده، تأیید و انقضا', to: '/dam/governance', end: true },
        { label: 'ردیابی استفاده در ماژول‌ها', to: '/dam/usage', end: true },
        { label: 'گزارش‌ها و حاکمیت DAM', to: '/dam/reports', end: true },
      ],
    },
    {
      id: 'content_module',
      label: 'عملیات محتوا (Content)',
      section: 'workspace_env',
      icon: FileText,
      defaultPath: '/content',
      items: [
        { label: 'میز تحریریه و اقلام محتوا', to: '/content', end: true },
        { label: 'ایده‌ها و بریف محتوایی', to: '/content/ideas', end: true },
        { label: 'چرخه‌بازبینی و دروازه کیفیت', to: '/content/workflow', end: true },
        { label: 'تقویم تحریریه و زمان‌بندی', to: '/content/calendar', end: true },
        { label: 'انتشار شبیه‌سازی‌شده و کانال‌ها', to: '/content/publications', end: true },
        { label: 'گزارش‌های تحریریه', to: '/content/reports', end: true },
      ],
    },
    {
      id: 'procurement_module',
      label: 'تدارکات و خرید (Procurement)',
      section: 'workspace_env',
      icon: ShoppingCart,
      defaultPath: '/procurement',
      items: [
        { label: 'چرخه کامل تدارکات تا پرداخت (P2P)', to: '/procurement', end: true },
      ],
    },

    // 2. Sales, Commerce & Operations (All original modules preserved)
    {
      id: 'store_dashboard',
      label: 'داشبورد مدیریت فروش',
      section: 'commerce_erp',
      icon: LayoutDashboard,
      defaultPath: '/store-overview',
      items: [{ label: 'داشبورد مدیریت فروش', to: '/store-overview', end: true }],
    },
    {
      id: 'sales',
      label: 'فروش و اسناد',
      section: 'commerce_erp',
      icon: ReceiptText,
      defaultPath: '/sales/invoices',
      items: [
        { label: 'فاکتورها و اسناد فروش', to: '/sales/invoices', end: true },
        { label: 'صدور فاکتور جدید', to: '/sales/invoices/new' },
        { label: 'فروش عمده و همکاران', to: '/sales/wholesale' },
        { label: 'پیش‌فاکتورهای رسمی', to: '/sales/proformas' },
        { label: 'برگشت از فروش (مرجوعی)', to: '/sales/returns' },
        { label: 'قیف مذاکرات B2B', to: '/sales/b2b-pipeline' },
        { label: 'پورتال سفارش همکار', to: '/sales/b2b-portal' },
        { label: 'یادآور خرید مجدد', to: '/sales/restock-reminders' },
        { label: 'حسابداری امانی', to: '/sales/consignment' },
      ],
    },
    {
      id: 'catalog',
      label: 'محصولات و قیمت‌گذاری',
      section: 'commerce_erp',
      icon: Package,
      defaultPath: '/products',
      items: [
        { label: 'فهرست محصولات', to: '/products', end: true },
        { label: 'دسته‌بندی‌ها', to: '/categories' },
        { label: 'بسته‌های محصول', to: '/products/bundles' },
        { label: 'کاتالوگ همکاران', to: '/products/catalogs' },
        { label: 'کیفیت کاتالوگ و نسخه‌ها', to: '/products/quality-audit' },
        { label: 'قیمت‌گذاری و تخفیف', to: '/pricing' },
      ],
    },
    {
      id: 'inventory',
      label: 'انبار و موجودی',
      section: 'commerce_erp',
      icon: Warehouse,
      defaultPath: '/inventory',
      items: [
        { label: 'موجودی و کاردکس', to: '/inventory', end: true },
        { label: 'مدیریت انبارها', to: '/inventory/warehouses' },
        { label: 'برنامه‌ریزی نقطه سفارش', to: '/inventory/reorder' },
        { label: 'انتقال بین انبارها', to: '/inventory/transfers' },
        { label: 'قرنطینه و آسیب‌دیدگی', to: '/inventory/quality' },
      ],
    },
    {
      id: 'purchasing',
      label: 'خرید و تأمین',
      section: 'commerce_erp',
      icon: ShoppingBag,
      defaultPath: '/purchasing/orders',
      items: [
        { label: 'سفارش‌های خرید', to: '/purchasing/orders' },
        { label: 'فاکتورهای خرید', to: '/purchasing/invoices' },
        { label: 'ثبت سند خرید جدید', to: '/purchasing/new' },
        { label: 'مقایسه تأمین‌کنندگان', to: '/purchasing/suppliers-compare' },
      ],
    },

    {
      id: 'parties',
      label: 'اشخاص و مشتریان',
      section: 'commerce_erp',
      icon: Users,
      defaultPath: '/parties',
      items: [
        { label: 'همه اشخاص', to: '/parties', end: true },
        { label: 'مشتریان خرد', to: '/parties/customers' },
        { label: 'فروشگاه‌های همکار', to: '/parties/partners' },
        { label: 'تأمین‌کنندگان', to: '/parties/suppliers' },
      ],
    },
    {
      id: 'cms_media',
      label: 'محتوا و رسانه',
      section: 'commerce_erp',
      icon: FileText,
      defaultPath: '/cms',
      items: [
        { label: 'مدیریت صفحات', to: '/cms', end: true },
        { label: 'استودیو محتوا', to: '/cms/content-studio' },
        { label: 'بنرها و اسلایدر', to: '/cms/banners' },
        { label: 'منوهای سایت', to: '/cms/menus' },
        { label: 'مقالات و وبلاگ', to: '/cms/articles' },
        { label: 'کتابخانه فایل و رسانه', to: '/media' },
      ],
    },
    {
      id: 'reports_bi',
      label: 'گزارش‌ها و تحلیل',
      section: 'commerce_erp',
      icon: BarChart3,
      defaultPath: '/reports/sales',
      items: [
        { label: 'گزارش پیشرفته فروش', to: '/reports/sales' },
        { label: 'تحلیل سودآوری', to: '/reports/profitability' },
        { label: 'تحلیل سبد خرید', to: '/reports/basket' },
        { label: 'شبیه‌ساز سناریو (What-If)', to: '/reports/simulator' },
        { label: 'گزارش انبار', to: '/reports/inventory' },
        { label: 'گزارش مالی', to: '/reports/finance' },
      ],
    },
    {
      id: 'operations_store',
      label: 'عملیات و تنظیمات فروش',
      section: 'commerce_erp',
      icon: Activity,
      defaultPath: '/operations/tasks',
      items: [
        { label: 'پایش ناهنجاری‌ها', to: '/operations/anomalies' },
        { label: 'کارتابل عملیات و وظایف', to: '/operations/tasks' },
        { label: 'بهره‌وری تیم', to: '/operations/productivity' },
        { label: 'اتوماسیون فرآیند', to: '/operations/automation' },
        { label: 'اعلان‌های عملیاتی', to: '/notifications' },
        { label: 'کاربران و پرسنل', to: '/settings/staff' },
        { label: 'نقش‌ها و مجوزها', to: '/settings/roles' },
        { label: 'تنظیمات کسب‌وکار', to: '/settings/business' },
      ],
    },

    // 3. Accounts, Organizations & Subscriptions
    {
      id: 'organizations',
      label: 'مدیریت سازمان‌ها',
      section: 'accounts_orgs',
      icon: Building2,
      defaultPath: '/organizations',
      items: [
        { label: 'فهرست سازمان‌های من', to: '/organizations', end: true },
        { label: 'نمای کلی سازمان فعال', to: `/organizations/${activeOrganizationId}`, end: true },
        { label: 'اعضای سازمان', to: `/organizations/${activeOrganizationId}/members` },
        { label: 'دعوت‌نامه‌های سازمان', to: `/organizations/${activeOrganizationId}/invitations` },
        { label: 'نقش‌ها و مجوزهای سازمان', to: `/organizations/${activeOrganizationId}/roles` },
        { label: 'تنظیمات سازمان', to: `/organizations/${activeOrganizationId}/settings` },
      ],
    },
    {
      id: 'subscriptions',
      label: 'اشتراک، سهمیه و مالی',
      section: 'accounts_orgs',
      icon: CreditCard,
      defaultPath: '/billing',
      items: [
        { label: 'اشتراک و مصرف منابع (شخصی)', to: '/billing', end: true },
        { label: 'طرح‌ها و مقایسه پلن‌ها (شخصی)', to: '/billing/plans' },
        {
          label: 'اشتراک و سهمیه سازمان فعال',
          to: `/organizations/${activeOrganizationId}/billing`,
          end: true,
        },
        {
          label: 'طرح‌ها و ارتقای سازمان فعال',
          to: `/organizations/${activeOrganizationId}/billing/plans`,
        },
        { label: 'پیش‌فاکتور، سفارش و پرداخت', to: '/billing/checkout' },
        { label: 'صورت‌حساب و سوابق مالی', to: '/billing/history' },
      ],
    },
    {
      id: 'account_services',
      label: 'حساب کاربری و خدمات',
      section: 'accounts_orgs',
      icon: UserCog,
      defaultPath: '/account/settings',
      items: [
        { label: 'پروفایل، امنیت و نشست‌ها', to: '/account/settings' },
        { label: 'صندوق اقدامات و دعوت‌ها', to: '/inbox' },
        { label: 'پیام‌های سیستمی', to: '/messages' },
        { label: 'پشتیبانی و تیکت‌ها', to: '/support' },
        { label: 'گزارش‌های خطا و باگ', to: '/settings/bug-reports' },
      ],
    },

    // 4. Platform Management
    {
      id: 'platform_admin',
      label: 'مدیریت پلتفرم',
      section: 'platform_core',
      icon: ShieldCheck,
      defaultPath: '/platform',
      items: [
        { label: 'نمای کلی پلتفرم', to: '/platform', end: true },
        { label: 'کاربران پلتفرم', to: '/platform/users' },
        { label: 'سازمان‌های پلتفرم', to: '/platform/organizations' },
        { label: 'طرح‌ها و قیمت‌گذاری', to: '/platform/plans' },
        { label: 'مالیات و کدهای تخفیف', to: '/platform/tax-promotions' },
        { label: 'مالی و تطبیق پرداخت', to: '/platform/billing' },
        { label: 'پیام‌رسان سراسری', to: '/platform/messages' },
        { label: 'پشتیبانی پلتفرم', to: '/platform/support' },
        { label: 'امنیت و نشست‌ها', to: '/platform/security' },
        { label: 'عملیات، رخداد و پشتیبان', to: '/platform/operations' },
        { label: 'یکپارچگی ۲۲ ماژول و سلامت داده', to: '/platform/integrity' },
      ],
    },
  ];
}

// Keep static export for compatibility if referenced elsewhere
export const SIDEBAR_GROUPS: NavGroup[] = buildSidebarGroups('ws-personal-main', 'org-ava-pars');

export const QUICK_SERVICE_ICONS = {
  inbox: Inbox,
};

export interface BreadcrumbSegment {
  label: string;
  to?: string;
}

export function resolveBreadcrumbs(pathname: string): BreadcrumbSegment[] {
  return resolveContextualBreadcrumbs({ pathname });
}

function _legacyResolveBreadcrumbsUnused(pathname: string): BreadcrumbSegment[] {
  if (pathname === '/') {
    return [{ label: 'مرکز حساب و فضاها' }, { label: 'نمای یکپارچه' }];
  }
  if (pathname === '/store-overview') {
    return [{ label: 'داشبورد مدیریت فروش' }, { label: 'نمای کلی فروش' }];
  }
  if (pathname.startsWith('/sales')) {
    const labelMap: Record<string, string> = {
      '/sales/invoices': 'فاکتورها و اسناد فروش',
      '/sales/invoices/new': 'صدور فاکتور جدید',
      '/sales/orders': 'سفارش‌ها و فاکتورها',
      '/sales/wholesale': 'فروش عمده و همکاران',
      '/sales/proformas': 'پیش‌فاکتورهای رسمی',
      '/sales/returns': 'برگشت از فروش (مرجوعی)',
      '/sales/b2b-pipeline': 'قیف مذاکرات B2B',
      '/sales/b2b-portal': 'پورتال سفارش همکار',
      '/sales/restock-reminders': 'یادآور خرید مجدد',
      '/sales/consignment': 'حسابداری امانی',
    };
    return [
      { label: 'فروش و اسناد', to: '/sales/invoices' },
      { label: labelMap[pathname] ?? 'جزئیات سند فروش' },
    ];
  }
  if (pathname.startsWith('/products') || pathname.startsWith('/categories') || pathname === '/pricing') {
    const labelMap: Record<string, string> = {
      '/products': 'فهرست محصولات',
      '/products/new': 'افزودن محصول جدید',
      '/products/bundles': 'بسته‌های محصول',
      '/products/catalogs': 'کاتالوگ همکاران',
      '/products/quality-audit': 'کیفیت کاتالوگ',
      '/products/revisions': 'نسخه‌های کاتالوگ',
      '/categories': 'دسته‌بندی‌ها',
      '/pricing': 'قیمت‌گذاری و تخفیف',
    };
    return [
      { label: 'محصولات و قیمت‌گذاری', to: '/products' },
      { label: labelMap[pathname] ?? 'جزئیات محصول / دسته‌بندی' },
    ];
  }
  if (pathname.startsWith('/inventory')) {
    const labelMap: Record<string, string> = {
      '/inventory': 'موجودی و کاردکس',
      '/inventory/warehouses': 'مدیریت انبارها',
      '/inventory/reorder': 'نقطه سفارش (ROP)',
      '/inventory/transfers': 'انتقال انبار',
      '/inventory/quality': 'قرنطینه و کیفیت',
    };
    return [
      { label: 'انبار و موجودی', to: '/inventory' },
      { label: labelMap[pathname] ?? 'مدیریت انبار' },
    ];
  }
  if (pathname.startsWith('/purchasing')) {
    const labelMap: Record<string, string> = {
      '/purchasing/orders': 'سفارش‌های خرید',
      '/purchasing/invoices': 'فاکتورهای خرید',
      '/purchasing/new': 'ثبت سند خرید جدید',
      '/purchasing/suppliers': 'تأمین‌کنندگان',
      '/purchasing/suppliers-compare': 'مقایسه تأمین‌کنندگان',
    };
    return [
      { label: 'خرید و تأمین', to: '/purchasing/orders' },
      { label: labelMap[pathname] ?? 'جزئیات سند خرید' },
    ];
  }
  if (pathname.startsWith('/finance')) {
    const labelMap: Record<string, string> = {
      '/finance': 'نمای کلی مالی (Overview)',
      '/finance/accounting': 'حسابداری، اسناد و دفتر کل',
      '/finance/journals/new': 'ثبت سند حسابداری جدید',
      '/finance/receivables': 'حساب‌های دریافتنی (AR)',
      '/finance/receivables/invoices/new': 'صدور فاکتور فروش جدید',
      '/finance/payables': 'حساب‌های پرداختنی (AP)',
      '/finance/payables/invoices/new': 'ثبت فاکتور خرید جدید',
      '/finance/treasury': 'خزانه‌داری، بانک و تطبیق',
      '/finance/income-expenses': 'درآمدها، هزینه‌ها و تکرارشونده',
      '/finance/budgets': 'بودجه، مراکز هزینه و پروژه‌ها',
      '/finance/reports': 'گزارش‌های مالی رسمی',
      '/finance/admin': 'تنظیمات مالی، مالیات و ممیزی',
      '/finance/transactions': 'تراکنش‌های خزانه',
      '/finance/receipts': 'دریافت‌ها و دریافتنی‌ها',
      '/finance/payments': 'پرداخت‌ها و پرداختنی‌ها',
      '/finance/expenses': 'مدیریت هزینه‌ها',
      '/finance/accounts': 'حساب‌های خزانه و بانک',
      '/finance/cost-centers': 'مراکز هزینه و بودجه',
      '/finance/payroll': 'حقوق و دستمزد (مکمل)',
      '/finance/due-calendar': 'تقویم سررسیدها',
      '/finance/cashflow': 'پیش‌بینی جریان نقد',
    };
    const leafLabel =
      labelMap[pathname] ??
      (pathname.startsWith('/finance/journals/')
        ? 'ویرایش سند حسابداری'
        : pathname.startsWith('/finance/accounts/')
          ? 'گردش و جزئیات حساب خزانه'
          : 'مدیریت مالی');
    return [
      { label: 'مدیریت مالی و حسابداری (Finance)', to: '/finance' },
      { label: leafLabel },
    ];
  }
  if (pathname.startsWith('/parties')) {
    const labelMap: Record<string, string> = {
      '/parties': 'همه اشخاص',
      '/parties/customers': 'مشتریان خرد',
      '/parties/partners': 'فروشگاه‌های همکار',
      '/parties/suppliers': 'تأمین‌کنندگان',
      '/parties/new': 'ثبت شخص جدید',
    };
    return [
      { label: 'اشخاص و مشتریان', to: '/parties' },
      { label: labelMap[pathname] ?? 'پرونده شخص' },
    ];
  }
  if (pathname.startsWith('/cms') || pathname === '/media') {
    const labelMap: Record<string, string> = {
      '/cms': 'مدیریت صفحات',
      '/cms/content-studio': 'استودیو محتوا',
      '/cms/banners': 'بنرها و اسلایدر',
      '/cms/menus': 'منوهای سایت',
      '/cms/articles': 'مقالات و وبلاگ',
      '/media': 'کتابخانه فایل و رسانه',
    };
    return [
      { label: 'محتوا و رسانه', to: '/cms' },
      { label: labelMap[pathname] ?? 'ویرایشگر محتوا' },
    ];
  }
  if (pathname.startsWith('/reports')) {
    const labelMap: Record<string, string> = {
      '/reports/sales': 'گزارش پیشرفته فروش',
      '/reports/profitability': 'تحلیل سودآوری',
      '/reports/basket': 'تحلیل سبد خرید',
      '/reports/simulator': 'شبیه‌ساز سناریو',
      '/reports/inventory': 'گزارش انبار',
      '/reports/finance': 'گزارش مالی',
    };
    return [
      { label: 'گزارش‌ها و تحلیل', to: '/reports/sales' },
      { label: labelMap[pathname] ?? 'گزارش تحلیلی' },
    ];
  }
  if (
    pathname.startsWith('/operations') ||
    pathname === '/notifications' ||
    pathname.startsWith('/settings/staff') ||
    pathname === '/settings/roles' ||
    pathname === '/settings/business'
  ) {
    const labelMap: Record<string, string> = {
      '/operations/anomalies': 'پایش ناهنجاری‌ها',
      '/operations/tasks': 'کارتابل عملیات و وظایف',
      '/operations/productivity': 'بهره‌وری تیم',
      '/operations/automation': 'اتوماسیون فرآیند',
      '/notifications': 'اعلان‌های عملیاتی',
      '/settings/staff': 'کاربران و پرسنل',
      '/settings/roles': 'نقش‌ها و مجوزها',
      '/settings/business': 'تنظیمات کسب‌وکار',
    };
    return [
      { label: 'عملیات و تنظیمات فروش', to: '/operations/tasks' },
      { label: labelMap[pathname] ?? 'جزئیات عملیات' },
    ];
  }
  if (pathname === '/personal') {
    return [{ label: 'فضاهای کاری من', to: '/workspaces' }, { label: 'داشبورد حساب شخصی' }];
  }
  if (pathname.startsWith('/account')) {
    return [{ label: 'حساب کاربری و خدمات', to: '/account/settings' }, { label: 'تنظیمات حساب و امنیت' }];
  }
  if (pathname === '/workspaces') {
    return [{ label: 'فضاهای کاری من' }, { label: 'فهرست همه فضاهای کاری' }];
  }
  if (pathname === '/forms') {
    return [{ label: 'فرم، رویداد و رقابت', to: '/forms' }, { label: 'فرم‌ساز (Forms)' }];
  }
  if (pathname === '/registrations') {
    return [{ label: 'فرم، رویداد و رقابت', to: '/forms' }, { label: 'سیستم ثبت‌نام و تیم‌ها' }];
  }
  if (pathname === '/surveys') {
    return [{ label: 'فرم، رویداد و رقابت', to: '/forms' }, { label: 'نظرسنجی و تحلیل آمار' }];
  }
  if (pathname === '/events') {
    return [{ label: 'فرم، رویداد و رقابت', to: '/forms' }, { label: 'مدیریت رویدادها' }];
  }
  if (pathname === '/competitions') {
    return [{ label: 'فرم، رویداد و رقابت', to: '/forms' }, { label: 'مدیریت مسابقات و داوری' }];
  }
  if (pathname === '/challenges') {
    return [{ label: 'فرم، رویداد و رقابت', to: '/forms' }, { label: 'مدیریت چالش‌ها' }];
  }
  if (pathname === '/campaigns') {
    return [{ label: 'فرم، رویداد و رقابت', to: '/forms' }, { label: 'مدیریت کمپین‌ها' }];
  }
  if (pathname.startsWith('/crm')) {
    const crmLabelMap: Record<string, string> = {
      '/crm': 'نمای کلی CRM و کارتابل من',
      '/crm/customers': 'مخاطبان، شرکت‌ها و ادغام',
      '/crm/leads': 'سرنخ‌ها و صلاحیت‌سنجی وزنی',
      '/crm/opportunities': 'پایپ‌لاین و فرصت‌های فروش',
      '/crm/proposals': 'پیشنهادهای فروش و بازنگری',
      '/crm/activities': 'فعالیت‌ها، پیگیری و ارتباطات',
      '/crm/marketing': 'بازاریابی، فرم‌ها و سگمنت‌ها',
      '/crm/service-cases': 'پرونده‌های خدمات مشتری',
      '/crm/reports': 'گزارش‌های ۱۹گانه و اهداف فروش',
      '/crm/admin': 'تنظیمات، قواعد و ممیزی CRM',
    };
    return [
      { label: 'ارتباط با مشتریان (CRM)', to: '/crm' },
      { label: crmLabelMap[pathname] ?? 'مدیریت ارتباط با مشتریان (CRM)' },
    ];
  }
  if (pathname.startsWith('/hrm')) {
    const hrmLabelMap: Record<string, string> = {
      '/hrm': 'نمای کلی منابع انسانی (HRM 2.0)',
      '/hrm/employees': 'کارکنان و پرونده‌ها',
      '/hrm/employees/new': 'ثبت کارمند جدید',
      '/hrm/organization': 'ساختار سازمانی و سمت‌ها',
      '/hrm/recruitment': 'جذب و استخدام (ATS)',
      '/hrm/lifecycle': 'آغاز و خاتمه همکاری',
      '/hrm/contracts': 'قراردادها و اسنپ‌شات‌ها',
      '/hrm/attendance': 'حضور، شیفت و تایم‌شیت',
      '/hrm/leave': 'مرخصی و دفترکل مانده',
      '/hrm/performance': 'عملکرد، اهداف و توسعه',
      '/hrm/training': 'آموزش و شکاف مهارتی',
      '/hrm/self-service': 'سلف‌سرویس و درخواست‌های HR',
      '/hrm/reports': 'گزارش‌های ۱۸گانه HR',
      '/hrm/admin': 'تنظیمات و ممیزی HR',
    };
    const leaf =
      hrmLabelMap[pathname] ??
      (pathname.startsWith('/hrm/employees/') && pathname.endsWith('/edit')
        ? 'ویرایش پرونده کارمند'
        : pathname.startsWith('/hrm/employees/')
          ? 'پرونده ۳۶۰ درجه کارمند'
          : 'مدیریت منابع انسانی');
    return [{ label: 'منابع انسانی (HRM)', to: '/hrm' }, { label: leaf }];
  }
  if (pathname === '/workflows') {
    return [{ label: 'گردش کار (Workflows)', to: '/workflows' }, { label: 'مرکز گردش کار و اجراها' }];
  }
  if (pathname === '/workflows/new') {
    return [{ label: 'گردش کار (Workflows)', to: '/workflows' }, { label: 'طراحی گردش کار جدید' }];
  }
  if (pathname.startsWith('/workflows/instances/')) {
    return [{ label: 'گردش کار (Workflows)', to: '/workflows' }, { label: 'جزئیات ۳۶۰ درجه اجرای گردش کار' }];
  }
  if (pathname.startsWith('/workflows/') && pathname.endsWith('/edit')) {
    return [{ label: 'گردش کار (Workflows)', to: '/workflows' }, { label: 'ویرایش و طراحی گردش کار' }];
  }
  if (pathname.startsWith('/workflows')) {
    return [{ label: 'گردش کار (Workflows)', to: '/workflows' }, { label: 'مدیریت گردش کار' }];
  }
  if (pathname.startsWith('/workspaces/') && pathname.includes('/modules/')) {
    const parts = pathname.split('/');
    const wsId = parts[2];
    const moduleSlug = parts[4];
    const mod = REGISTERED_MODULES_CATALOG.find((m) => m.routeSlug === moduleSlug);
    return [
      { label: 'فضاهای کاری', to: '/workspaces' },
      { label: 'مدیریت ماژول‌ها', to: `/workspaces/${wsId}` },
      { label: mod ? mod.titleFa : 'ماژول فضای کاری' },
    ];
  }
  if (pathname.startsWith('/workspaces/')) {
    return [
      { label: 'فضاهای کاری من', to: '/workspaces' },
      { label: 'کنسول فضای کاری و ماژول‌ها' },
    ];
  }
  if (pathname === '/organizations') {
    return [{ label: 'مدیریت سازمان‌ها' }, { label: 'فهرست سازمان‌های من' }];
  }
  if (pathname.startsWith('/organizations/') && pathname.endsWith('/members')) {
    return [{ label: 'مدیریت سازمان‌ها', to: '/organizations' }, { label: 'اعضای سازمان' }];
  }
  if (pathname.startsWith('/organizations/') && pathname.endsWith('/invitations')) {
    return [{ label: 'مدیریت سازمان‌ها', to: '/organizations' }, { label: 'دعوت‌نامه‌های سازمان' }];
  }
  if (pathname.startsWith('/organizations/') && pathname.endsWith('/roles')) {
    return [{ label: 'مدیریت سازمان‌ها', to: '/organizations' }, { label: 'نقش‌ها و مجوزهای سازمان' }];
  }
  if (pathname.startsWith('/organizations/') && pathname.endsWith('/settings')) {
    return [{ label: 'مدیریت سازمان‌ها', to: '/organizations' }, { label: 'تنظیمات سازمان' }];
  }
  if (pathname.startsWith('/organizations/') && pathname.includes('/billing/plans')) {
    return [{ label: 'اشتراک، سهمیه و مالی', to: '/billing' }, { label: 'طرح‌های اشتراک سازمانی' }];
  }
  if (pathname.startsWith('/organizations/') && pathname.includes('/billing/checkout')) {
    return [{ label: 'اشتراک، سهمیه و مالی', to: '/billing' }, { label: 'پیش‌فاکتور و پرداخت سازمان' }];
  }
  if (pathname.startsWith('/organizations/') && pathname.includes('/billing/history')) {
    return [{ label: 'اشتراک، سهمیه و مالی', to: '/billing' }, { label: 'سوابق مالی سازمان' }];
  }
  if (pathname.startsWith('/organizations/') && pathname.endsWith('/billing')) {
    return [{ label: 'اشتراک، سهمیه و مالی', to: '/billing' }, { label: 'اشتراک و سهمیه سازمان' }];
  }
  if (pathname.startsWith('/organizations/')) {
    return [{ label: 'مدیریت سازمان‌ها', to: '/organizations' }, { label: 'نمای کلی سازمان' }];
  }
  if (pathname.startsWith('/invitations/')) {
    return [{ label: 'مدیریت سازمان‌ها', to: '/organizations' }, { label: 'پذیرش دعوت‌نامه' }];
  }
  if (pathname.startsWith('/billing')) {
    const labelMap: Record<string, string> = {
      '/billing': 'اشتراک و مصرف منابع (شخصی)',
      '/billing/plans': 'طرح‌ها و مقایسه پلن‌ها',
      '/billing/checkout': 'پیش‌فاکتور، سفارش و پرداخت',
      '/billing/history': 'صورت‌حساب و سوابق مالی',
    };
    return [
      { label: 'اشتراک، سهمیه و مالی', to: '/billing' },
      { label: labelMap[pathname] ?? 'اشتراک و صورت‌حساب' },
    ];
  }
  if (pathname === '/inbox') {
    return [{ label: 'حساب کاربری و خدمات', to: '/account/settings' }, { label: 'صندوق اقدامات و دعوت‌ها' }];
  }
  if (pathname === '/messages') {
    return [{ label: 'حساب کاربری و خدمات', to: '/account/settings' }, { label: 'پیام‌های سیستمی' }];
  }
  if (pathname === '/support') {
    return [{ label: 'حساب کاربری و خدمات', to: '/account/settings' }, { label: 'پشتیبانی و تیکت‌ها' }];
  }
  if (pathname === '/settings/bug-reports') {
    return [{ label: 'حساب کاربری و خدمات', to: '/account/settings' }, { label: 'گزارش‌های خطا و باگ' }];
  }
  if (pathname.startsWith('/platform')) {
    const labelMap: Record<string, string> = {
      '/platform': 'نمای کلی پلتفرم',
      '/platform/users': 'کاربران پلتفرم',
      '/platform/organizations': 'سازمان‌های پلتفرم',
      '/platform/plans': 'طرح‌ها و قیمت‌گذاری',
      '/platform/tax-promotions': 'مالیات و کدهای تخفیف',
      '/platform/billing': 'مالی و تطبیق پرداخت',
      '/platform/messages': 'پیام‌رسان سراسری',
      '/platform/support': 'پشتیبانی پلتفرم',
      '/platform/security': 'امنیت و نشست‌ها',
      '/platform/operations': 'عملیات، رخداد و پشتیبان',
      '/platform/integrity': 'یکپارچگی ۲۲ ماژول، سلامت داده و پشتیبان',
    };
    return [
      { label: 'مدیریت پلتفرم', to: '/platform' },
      { label: labelMap[pathname] ?? 'مدیریت پلتفرم' },
    ];
  }

  if (/^\/forms\/[^/]+\/studio/.test(pathname)) {
    return [
      { label: 'فرم، رویداد و رقابت', to: '/forms' },
      { label: 'استودیو طراحی فرم ۲.۰' },
    ];
  }
  if (pathname === '/tasks') {
    return [
      { label: 'پروژه‌ها و وظایف (PM)', to: '/projects' },
      { label: 'کارتابل جامع وظایف' },
    ];
  }
  if (pathname.startsWith('/projects')) {
    const labelMap: Record<string, string> = {
      '/projects': 'پورتفولیو و نمای کلی پروژه‌ها',
      '/projects/list': 'فهرست پروژه‌ها و الگوها',
      '/projects/planning': 'برنامه‌ریزی، گانت و مسیر بحرانی',
      '/projects/resources': 'منابع، ظرفیت و بار کاری',
      '/projects/financials': 'کنترل مالی و تدارکات پروژه‌ها',
      '/projects/risks': 'ریسک‌ها، موانع و تغییرات (CR)',
      '/projects/reports': 'گزارش‌ها و پیش‌بینی تحویل',
      '/projects/admin': 'تنظیمات و الگوهای PM',
    };
    return [
      { label: 'پروژه‌ها و وظایف (PM)', to: '/projects' },
      { label: labelMap[pathname] ?? 'میز کار ۳۶۰ درجه پروژه' },
    ];
  }
  if (pathname.startsWith('/calendar')) {
    const labelMap: Record<string, string> = {
      '/calendar': 'نمای اصلی تقویم',
      '/calendar/calendars': 'تقویم‌ها و قواعد تکرار',
      '/calendar/team': 'برنامه‌ریزی تیم و تشخیص تداخل',
      '/calendar/resources': 'اتاق‌ها و رزرو منابع',
      '/calendar/reports': 'تحلیل زمان و بهره‌وری منابع',
      '/calendar/admin': 'تنظیمات، ICS و مهاجرت v11',
    };
    return [
      { label: 'تقویم و رزرواسیون (Calendar)', to: '/calendar' },
      { label: labelMap[pathname] ?? 'تقویم فضای کاری' },
    ];
  }
  if (pathname.startsWith('/meetings')) {
    const labelMap: Record<string, string> = {
      '/meetings': 'میز کار جلسات',
      '/meetings/list': 'فهرست جلسات و سری‌ها',
      '/meetings/decisions': 'دفتر مصوبات و اقدامات پیگیری',
      '/meetings/reports': 'گزارش اثربخشی جلسات',
      '/meetings/admin': 'انواع، حدنصاب و الگوها',
    };
    return [
      { label: 'جلسات و مصوبات (Meetings)', to: '/meetings' },
      { label: labelMap[pathname] ?? 'فضای ۳۶۰ درجه جلسه' },
    ];
  }
  if (pathname.startsWith('/goals')) {
    const labelMap: Record<string, string> = {
      '/goals': 'نمای کلی اهداف و OKR',
      '/goals/planning': 'برنامه‌ریزی، سلسله‌مراتب و الگوها',
      '/goals/okrs': 'چرخه‌های OKR و نتایج کلیدی',
      '/goals/execution': 'چک‌این، ابتکارات و بازبینی‌ها',
      '/goals/reports': 'گزارش‌ها و تحلیل اهداف',
      '/goals/admin': 'تنظیمات، پشتیبان و مهاجرت v12',
    };
    return [
      { label: 'اهداف و OKR (Goals)', to: '/goals' },
      { label: labelMap[pathname] ?? 'میز کار ۳۶۰ درجه هدف' },
    ];
  }
  if (pathname.startsWith('/habits')) {
    const labelMap: Record<string, string> = {
      '/habits': 'میز امروز و ثبت عادت‌ها',
      '/habits/directory': 'فهرست، نسخه‌بندی برنامه و الگوها',
      '/habits/tracking': 'شبکه پیگیری، استثنا و ژورنال',
      '/habits/programs': 'روتین‌ها، دستاوردها و حریم خصوصی',
      '/habits/reports': 'گزارش ثبات و رشته‌ها (Streaks)',
      '/habits/admin': 'تنظیمات و ممیزی عادت‌ها',
    };
    return [
      { label: 'عادت‌ها و بهره‌وری (Habits)', to: '/habits' },
      { label: labelMap[pathname] ?? 'مدیریت عادت‌ها' },
    ];
  }
  if (pathname.startsWith('/chat')) {
    const labelMap: Record<string, string> = {
      '/chat': 'میز کار گفتگوها و کانال‌ها',
      '/chat/channels': 'مدیریت کانال‌ها، اعضا و حاکمیت',
      '/chat/search': 'جستجوی مجاز و پیام‌های ذخیره‌شده',
      '/chat/admin': 'گزارش‌ها، نظارت و ممیزی چت',
    };
    return [
      { label: 'گفتگو و همکاری (Chat)', to: '/chat' },
      { label: labelMap[pathname] ?? 'میز کار گفتگوها' },
    ];
  }
  if (pathname.startsWith('/operational-records')) {
    const labelMap: Record<string, string> = {
      '/operational-records': 'فهرست و داشبورد سوابق عملیاتی',
      '/operational-records/registries': 'دفاتر ثبت و استودیو اسکیما',
      '/operational-records/intake': 'ورودی فرم‌ها، الگوها و تصاعد',
      '/operational-records/reports': 'گزارش‌ها، وارد/خروجی و ممیزی',
    };
    return [
      { label: 'سوابق عملیاتی (Records)', to: '/operational-records' },
      { label: labelMap[pathname] ?? 'پرونده ۳۶۰ درجه سابقه عملیاتی' },
    ];
  }
  if (pathname.startsWith('/notes')) {
    const labelMap: Record<string, string> = {
      '/notes': 'میز کار و ویرایشگر ساختاریافته',
      '/notes/notebooks': 'دفترچه‌ها و فضای دانش',
      '/notes/discovery': 'کشف، برچسب‌ها و گراف پیوند',
      '/notes/templates': 'الگوهای آماده یادداشت',
      '/notes/reports': 'گزارش‌ها و سلامت دانش',
    };
    return [
      { label: 'یادداشت و پایگاه دانش (Notes)', to: '/notes' },
      { label: labelMap[pathname] ?? 'جزئیات یادداشت' },
    ];
  }
  if (pathname.startsWith('/dam')) {
    const labelMap: Record<string, string> = {
      '/dam': 'کتابخانه و متادیتای دارایی‌ها',
      '/dam/organize': 'پوشه‌ها، مجموعه‌ها و تاکسونومی',
      '/dam/governance': 'حقوق استفاده، تأیید و انقضا',
      '/dam/usage': 'ردیابی استفاده در ماژول‌ها',
      '/dam/reports': 'گزارش‌ها و حاکمیت DAM',
    };
    return [
      { label: 'دارایی‌های دیجیتال (DAM)', to: '/dam' },
      { label: labelMap[pathname] ?? 'جزئیات دارایی' },
    ];
  }
  if (pathname.startsWith('/content')) {
    const labelMap: Record<string, string> = {
      '/content': 'میز تحریریه و اقلام محتوا',
      '/content/ideas': 'ایده‌ها و بریف محتوایی',
      '/content/workflow': 'چرخه‌بازبینی و دروازه کیفیت',
      '/content/calendar': 'تقویم تحریریه و زمان‌بندی',
      '/content/publications': 'انتشار شبیه‌سازی‌شده و کانال‌ها',
      '/content/reports': 'گزارش‌های تحریریه',
    };
    return [
      { label: 'عملیات محتوا (Content)', to: '/content' },
      { label: labelMap[pathname] ?? 'جزئیات محتوا' },
    ];
  }
  if (pathname.startsWith('/procurement')) {
    return [
      { label: 'تدارکات و خرید (Procurement)', to: '/procurement' },
      { label: 'چرخه کامل تدارکات تا پرداخت (P2P)' },
    ];
  }

  return [{ label: 'مرکز حساب و فضاها', to: '/' }, { label: 'صفحه جاری' }];
}

export function findGroupForPath(pathname: string): string {
  if (pathname === '/') return 'workspace_hub';
  if (pathname === '/store-overview') return 'store_dashboard';
  if (pathname.startsWith('/sales')) return 'sales';
  if (pathname.startsWith('/products') || pathname.startsWith('/categories') || pathname === '/pricing') {
    return 'catalog';
  }
  if (pathname.startsWith('/inventory')) return 'inventory';
  if (pathname.startsWith('/purchasing')) return 'purchasing';
  if (pathname.startsWith('/finance')) return 'finance';
  if (pathname.startsWith('/parties')) return 'parties';
  if (pathname.startsWith('/cms') || pathname === '/media') return 'cms_media';
  if (pathname.startsWith('/reports')) return 'reports_bi';
  if (
    pathname.startsWith('/operations') ||
    pathname === '/notifications' ||
    pathname.startsWith('/settings/staff') ||
    pathname === '/settings/roles' ||
    pathname === '/settings/business'
  ) {
    return 'operations_store';
  }
  if (
    pathname.startsWith('/forms') ||
    pathname.startsWith('/registrations') ||
    pathname.startsWith('/surveys') ||
    pathname.startsWith('/events') ||
    pathname.startsWith('/competitions') ||
    pathname.startsWith('/challenges') ||
    pathname.startsWith('/campaigns')
  ) {
    return 'engagement_modules';
  }
  if (pathname.startsWith('/crm')) {
    return 'crm_module';
  }
  if (pathname.startsWith('/hrm')) {
    return 'hrm_module';
  }
  if (pathname.startsWith('/projects') || pathname.startsWith('/tasks')) {
    return 'projects_module';
  }
  if (pathname.startsWith('/calendar')) {
    return 'calendar_module';
  }
  if (pathname.startsWith('/meetings')) {
    return 'meetings_module';
  }
  if (pathname.startsWith('/goals')) {
    return 'goals_module';
  }
  if (pathname.startsWith('/habits')) {
    return 'habits_module';
  }
  if (pathname.startsWith('/workflows')) {
    return 'workflows_module';
  }
  if (pathname.startsWith('/chat')) {
    return 'chat_module';
  }
  if (pathname.startsWith('/operational-records')) {
    return 'operational_records_module';
  }
  if (pathname.startsWith('/notes')) {
    return 'notes_module';
  }
  if (pathname.startsWith('/dam')) {
    return 'dam_module';
  }
  if (pathname.startsWith('/content')) {
    return 'content_module';
  }
  if (pathname.startsWith('/procurement')) {
    return 'procurement_module';
  }
  if (pathname.startsWith('/workspaces') || pathname.startsWith('/personal')) {
    return 'workspaces_account';
  }
  if (pathname.startsWith('/organizations') && pathname.includes('/billing')) {
    return 'subscriptions';
  }
  if (pathname.startsWith('/organizations') || pathname.startsWith('/invitations')) {
    return 'organizations';
  }
  if (pathname.startsWith('/billing')) {
    return 'subscriptions';
  }
  if (
    pathname.startsWith('/account') ||
    pathname === '/inbox' ||
    pathname === '/messages' ||
    pathname === '/support' ||
    pathname.startsWith('/settings')
  ) {
    return 'account_services';
  }
  if (pathname.startsWith('/platform')) return 'platform_admin';
  return 'workspace_hub';
}
