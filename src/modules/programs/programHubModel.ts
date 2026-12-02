import type { ModuleCapabilityTier } from '../../core/templates/workspaceTemplates';

export type ProgramSectionKey =
  | 'overview'
  | 'form'
  | 'audience'
  | 'tasks'
  | 'finance'
  | 'procurement'
  | 'content'
  | 'survey'
  | 'modules';

export type ProgramLifecycleStatus =
  | 'planning'
  | 'registration_open'
  | 'in_progress'
  | 'completed';

export interface ProgramModuleSetting {
  sectionKey: Exclude<ProgramSectionKey, 'overview' | 'modules'>;
  sourceModuleKey: string;
  titleFa: string;
  descriptionFa: string;
  enabled: boolean;
  tier: ModuleCapabilityTier;
  availableCapabilities: { key: string; label: string }[];
  enabledCapabilities: string[];
}

export interface ProgramTimelineItem {
  id: string;
  phase: 'pre_event' | 'live_event' | 'post_event';
  title: string;
  dateJalali: string;
  timeRange: string;
  ownerName: string;
  done: boolean;
}

export interface ProgramFormField {
  id: string;
  label: string;
  type: 'text' | 'phone' | 'email' | 'select' | 'textarea';
  required: boolean;
  placeholder?: string;
}

export interface ProgramRegistrationFormConfig {
  formTitle: string;
  description: string;
  isOpen: boolean;
  capacity: number;
  requiresApproval: boolean;
  registrationFeeToman: number;
  openDateJalali: string;
  closeDateJalali: string;
  confirmationMessage: string;
  publicSlug: string;
  fields: ProgramFormField[];
}

export interface ProgramRegistrant {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  organization: string;
  status: 'confirmed' | 'pending' | 'checked_in' | 'cancelled';
  paidToman: number;
  registeredAtJalali: string;
}

export interface ProgramTeamMember {
  id: string;
  fullName: string;
  role: string;
  responsibility: string;
  phone: string;
}

export interface ProgramTaskItem {
  id: string;
  title: string;
  assigneeName: string;
  phase: 'pre_event' | 'live_event' | 'post_event';
  dueDateJalali: string;
  priority: 'high' | 'medium' | 'low';
  status: 'todo' | 'in_progress' | 'done';
}

export interface ProgramFinanceEntry {
  id: string;
  kind: 'expense' | 'income';
  title: string;
  category: string;
  amountToman: number;
  dateJalali: string;
  status: 'paid' | 'pending';
  linkedProcurementId?: string;
}

export interface ProgramProcurementItem {
  id: string;
  title: string;
  quantityLabel: string;
  vendor: string;
  estimatedToman: number;
  actualToman: number;
  buyerName: string;
  status: 'requested' | 'purchased' | 'delivered';
  paidInFinance: boolean;
}

export interface ProgramContentItem {
  id: string;
  kind: 'landing' | 'announcement' | 'agenda_note' | 'checklist';
  title: string;
  body: string;
  published: boolean;
  updatedAtJalali: string;
}

export interface ProgramSurveyQuestion {
  id: string;
  text: string;
  type: 'rating' | 'text' | 'yes_no';
  required: boolean;
}

export interface ProgramSurveyResponse {
  id: string;
  respondentName: string;
  rating: number;
  comment: string;
  submittedAtJalali: string;
}

export interface ProgramSurveyConfig {
  title: string;
  isActive: boolean;
  thankYouMessage: string;
  questions: ProgramSurveyQuestion[];
  responses: ProgramSurveyResponse[];
  wrapUpChecklist: { id: string; label: string; done: boolean }[];
}

export interface IntegratedProgram {
  id: string;
  workspaceId: string;
  title: string;
  subtitle: string;
  category: string;
  status: ProgramLifecycleStatus;
  startDateJalali: string;
  endDateJalali: string;
  location: string;
  budgetToman: number;
  modules: ProgramModuleSetting[];
  timeline: ProgramTimelineItem[];
  registrationForm: ProgramRegistrationFormConfig;
  audiences: ProgramRegistrant[];
  teamMembers: ProgramTeamMember[];
  tasks: ProgramTaskItem[];
  financeEntries: ProgramFinanceEntry[];
  procurementItems: ProgramProcurementItem[];
  contentItems: ProgramContentItem[];
  survey: ProgramSurveyConfig;
}

export interface ProgramKpiSummary {
  totalRegistrants: number;
  confirmedOrCheckedIn: number;
  checkedInCount: number;
  capacityPercent: number;
  tasksTotal: number;
  tasksDone: number;
  tasksProgressPercent: number;
  totalExpensesToman: number;
  paidExpensesToman: number;
  totalIncomeToman: number;
  remainingBudgetToman: number;
  budgetUsedPercent: number;
  procurementTotal: number;
  procurementDelivered: number;
  surveyAverageRating: number | null;
  activeModulesCount: number;
}

export function buildDefaultProgramModules(): ProgramModuleSetting[] {
  return [
    {
      sectionKey: 'form',
      sourceModuleKey: 'forms',
      titleFa: 'فرم ثبت‌نام و تنظیمات',
      descriptionFa: 'ساخت فیلدهای فرم ثبت‌نام، ظرفیت، بازه زمانی و پیام تأیید اختصاصی این برنامه.',
      enabled: true,
      tier: 'standard',
      availableCapabilities: [
        { key: 'custom_fields', label: 'فیلدهای سفارشی فرم' },
        { key: 'capacity_limit', label: 'کنترل ظرفیت و زمان‌بندی' },
        { key: 'manual_approval', label: 'تأیید دستی ثبت‌نام‌ها' },
        { key: 'fee_collection', label: 'دریافت هزینه ثبت‌نام' },
      ],
      enabledCapabilities: ['custom_fields', 'capacity_limit', 'manual_approval', 'fee_collection'],
    },
    {
      sectionKey: 'audience',
      sourceModuleKey: 'crm',
      titleFa: 'مخاطبان و اعضای اجرایی',
      descriptionFa: 'فهرست ثبت‌نام‌کنندگان، وضعیت حضور و لیست اعضای تیم برگزاری برنامه.',
      enabled: true,
      tier: 'simple',
      availableCapabilities: [
        { key: 'registrants_list', label: 'لیست مخاطبان و جست‌وجو' },
        { key: 'checkin_tracking', label: 'ثبت حضور و پذیرش روز برنامه' },
        { key: 'team_directory', label: 'لیست اعضا و شرح مسئولیت‌ها' },
      ],
      enabledCapabilities: ['registrants_list', 'checkin_tracking', 'team_directory'],
    },
    {
      sectionKey: 'tasks',
      sourceModuleKey: 'tasks',
      titleFa: 'کارها و وضعیت اجرا',
      descriptionFa: 'مدیریت کارهای تیم اجرایی، مسئول هر کار، اولویت و وضعیت پیشرفت.',
      enabled: true,
      tier: 'standard',
      availableCapabilities: [
        { key: 'task_list', label: 'لیست کارها و مسئولان' },
        { key: 'phase_grouping', label: 'تفکیک مراحل قبل، حین و بعد از برنامه' },
        { key: 'priority_due', label: 'اولویت و سررسید شمسی' },
      ],
      enabledCapabilities: ['task_list', 'phase_grouping', 'priority_due'],
    },
    {
      sectionKey: 'finance',
      sourceModuleKey: 'finance',
      titleFa: 'مالی، بودجه و پرداخت‌ها',
      descriptionFa: 'کنترل بودجه برنامه، ثبت هزینه‌ها، درآمدهای ثبت‌نام/حمایت و وضعیت پرداخت.',
      enabled: true,
      tier: 'simple',
      availableCapabilities: [
        { key: 'budget_cap', label: 'بودجه کل و مانده لحظه‌ای' },
        { key: 'expense_income', label: 'ثبت هزینه‌ها و درآمدها' },
        { key: 'payment_status', label: 'پایش پرداخت‌شده و در انتظار پرداخت' },
      ],
      enabledCapabilities: ['budget_cap', 'expense_income', 'payment_status'],
    },
    {
      sectionKey: 'procurement',
      sourceModuleKey: 'procurement',
      titleFa: 'لیست خریدها و تدارکات',
      descriptionFa: 'مدیریت اقلام خریدنی، تأمین‌کننده، هزینه برآوردی/واقعی و ثبت مستقیم پرداخت در مالی.',
      enabled: true,
      tier: 'simple',
      availableCapabilities: [
        { key: 'shopping_items', label: 'لیست اقلام خرید و تعداد' },
        { key: 'vendor_price', label: 'تأمین‌کننده و مقایسه برآورد با هزینه واقعی' },
        { key: 'finance_sync', label: 'ثبت یک‌کلیکی پرداخت در بخش مالی' },
      ],
      enabledCapabilities: ['shopping_items', 'vendor_price', 'finance_sync'],
    },
    {
      sectionKey: 'content',
      sourceModuleKey: 'content',
      titleFa: 'محتوا و اطلاع‌رسانی',
      descriptionFa: 'متن معرفی صفحه برنامه، اطلاعیه‌ها، یادداشت نشست‌ها و چک‌لیست انتشار.',
      enabled: true,
      tier: 'simple',
      availableCapabilities: [
        { key: 'landing_copy', label: 'متن معرفی و جزئیات صفحه برنامه' },
        { key: 'announcements', label: 'اطلاعیه‌ها و یادآوری مخاطبان' },
        { key: 'agenda_notes', label: 'یادداشت‌های کنداکتور و سخنرانان' },
      ],
      enabledCapabilities: ['landing_copy', 'announcements', 'agenda_notes'],
    },
    {
      sectionKey: 'survey',
      sourceModuleKey: 'surveys',
      titleFa: 'اختتامیه و فرم نظرسنجی',
      descriptionFa: 'طراحی فرم نظرسنجی پس از برنامه، بررسی پاسخ‌ها، امتیاز رضایت و چک‌لیست اختتامیه.',
      enabled: true,
      tier: 'standard',
      availableCapabilities: [
        { key: 'survey_builder', label: 'سوالات و تنظیمات فرم نظرسنجی' },
        { key: 'satisfaction_score', label: 'محاسبه میانگین رضایت و بازخوردها' },
        { key: 'wrapup_checklist', label: 'چک‌لیست رسمی اتمام و گزارش نهایی' },
      ],
      enabledCapabilities: ['survey_builder', 'satisfaction_score', 'wrapup_checklist'],
    },
  ];
}

export function buildDefaultIntegratedPrograms(workspaceId: string): IntegratedProgram[] {
  return [
    {
      id: 'prg-summit-1405',
      workspaceId,
      title: 'همایش سالانه فناوری و محصول ۱۴۰۵',
      subtitle: 'برنامه یک‌روزه با حضور مدیران محصول، تیم‌های فنی و مشتریان کلیدی به همراه کارگاه‌های تخصصی.',
      category: 'همایش و رویداد حضوری',
      status: 'registration_open',
      startDateJalali: '۱۴۰۵/۱۰/۱۸',
      endDateJalali: '۱۴۰۵/۱۰/۱۸',
      location: 'تهران — مرکز همایش‌های نوآوری آوا پارس',
      budgetToman: 85_000_000,
      modules: buildDefaultProgramModules(),
      timeline: [
        {
          id: 'tl-1',
          phase: 'pre_event',
          title: 'انتشار صفحه ثبت‌نام و ارسال دعوت‌نامه مشتریان کلیدی',
          dateJalali: '۱۴۰۵/۰۹/۲۰',
          timeRange: '۱۰:۰۰ تا ۱۲:۰۰',
          ownerName: 'سارا رضایی',
          done: true,
        },
        {
          id: 'tl-2',
          phase: 'pre_event',
          title: 'نهایی‌سازی قرارداد سالن، پذیرایی و تجهیزات صوتی',
          dateJalali: '۱۴۰۵/۱۰/۰۵',
          timeRange: '۱۴:۰۰ تا ۱۶:۳۰',
          ownerName: 'امیرحسین کاظمی',
          done: true,
        },
        {
          id: 'tl-3',
          phase: 'live_event',
          title: 'پذیرش مهمانان، تحویل کارت ورود و صبحانه خوش‌آمدگویی',
          dateJalali: '۱۴۰۵/۱۰/۱۸',
          timeRange: '۰۸:۳۰ تا ۰۹:۳۰',
          ownerName: 'پریسا نوری',
          done: false,
        },
        {
          id: 'tl-4',
          phase: 'live_event',
          title: 'سخنرانی افتتاحیه و پنل تخصصی نقشه راه محصول',
          dateJalali: '۱۴۰۵/۱۰/۱۸',
          timeRange: '۰۹:۳۰ تا ۱۲:۰۰',
          ownerName: 'سارا رضایی',
          done: false,
        },
        {
          id: 'tl-5',
          phase: 'post_event',
          title: 'ارسال فرم نظرسنجی، جمع‌بندی مالی و انتشار گزارش اختتامیه',
          dateJalali: '۱۴۰۵/۱۰/۲۰',
          timeRange: '۱۱:۰۰ تا ۱۵:۰۰',
          ownerName: 'امیرحسین کاظمی',
          done: false,
        },
      ],
      registrationForm: {
        formTitle: 'فرم ثبت‌نام همایش سالانه فناوری و محصول ۱۴۰۵',
        description: 'تکمیل مشخصات جهت صدور کارت ورود، انتخاب کارگاه تخصصی و دریافت برنامه زمانی.',
        isOpen: true,
        capacity: 120,
        requiresApproval: false,
        registrationFeeToman: 450_000,
        openDateJalali: '۱۴۰۵/۰۹/۱۵',
        closeDateJalali: '۱۴۰۵/۱۰/۱۵',
        confirmationMessage: 'ثبت‌نام شما با موفقیت ثبت شد. کارت ورود و کد پذیرش به شماره تماس شما ارسال خواهد شد.',
        publicSlug: 'summit-product-1405',
        fields: [
          { id: 'ff-1', label: 'نام و نام خانوادگی', type: 'text', required: true, placeholder: 'مثال: رضا کریمی' },
          { id: 'ff-2', label: 'شماره تماس همراه', type: 'phone', required: true, placeholder: '۰۹۱۲۳۴۵۶۷۸۹' },
          { id: 'ff-3', label: 'ایمیل کاری', type: 'email', required: true, placeholder: 'name@company.ir' },
          { id: 'ff-4', label: 'سازمان یا شرکت', type: 'text', required: false, placeholder: 'نام شرکت' },
          { id: 'ff-5', label: 'علاقه‌مندی کارگاه تخصصی', type: 'select', required: true, placeholder: 'انتخاب کارگاه' },
        ],
      },
      audiences: [
        {
          id: 'aud-1',
          fullName: 'مهدی شریفی',
          phone: '۰۹۱۲۴۴۵۷۸۹۰',
          email: 'm.sharifi@parscloud.ir',
          organization: 'ابرپارس سامانه',
          status: 'confirmed',
          paidToman: 450_000,
          registeredAtJalali: '۱۴۰۵/۰۹/۲۲',
        },
        {
          id: 'aud-2',
          fullName: 'نگار فرهادی',
          phone: '۰۹۳۵۲۲۱۱۴۴۰',
          email: 'negar@fardadtech.ir',
          organization: 'فناوری فرداد',
          status: 'checked_in',
          paidToman: 450_000,
          registeredAtJalali: '۱۴۰۵/۰۹/۲۴',
        },
        {
          id: 'aud-3',
          fullName: 'کاوه محمدی',
          phone: '۰۹۱۹۸۷۶۵۴۳۲',
          email: 'kaveh@novindata.ir',
          organization: 'نوین داده گستر',
          status: 'pending',
          paidToman: 0,
          registeredAtJalali: '۱۴۰۵/۰۹/۲۹',
        },
        {
          id: 'aud-4',
          fullName: 'الهام کریمی',
          phone: '۰۹۱۲۷۷۸۹۰۱۲',
          email: 'e.karimi@rahaward.ir',
          organization: 'استودیو رهاورد',
          status: 'confirmed',
          paidToman: 450_000,
          registeredAtJalali: '۱۴۰۵/۱۰/۰۱',
        },
      ],
      teamMembers: [
        {
          id: 'tm-1',
          fullName: 'سارا رضایی',
          role: 'مدیر کل برنامه',
          responsibility: 'نظارت بر کنداکتور، سخنرانان و بودجه کل',
          phone: '۰۹۱۲۳۴۵۶۷۸۹',
        },
        {
          id: 'tm-2',
          fullName: 'امیرحسین کاظمی',
          role: 'مسئول مالی و تدارکات',
          responsibility: 'قرارداد سالن، خرید اقلام و تسویه پرداخت‌ها',
          phone: '۰۹۱۲۲۲۳۳۴۴۵',
        },
        {
          id: 'tm-3',
          fullName: 'پریسا نوری',
          role: 'مسئول پذیرش و محتوا',
          responsibility: 'پشتیبانی ثبت‌نام‌کنندگان، اطلاع‌رسانی و نظرسنجی',
          phone: '۰۹۳۵۹۹۸۸۷۷۶',
        },
      ],
      tasks: [
        {
          id: 'tsk-1',
          title: 'طراحی و چاپ کارت ورود و پکیج خوش‌آمدگویی شرکت‌کنندگان',
          assigneeName: 'پریسا نوری',
          phase: 'pre_event',
          dueDateJalali: '۱۴۰۵/۱۰/۱۰',
          priority: 'high',
          status: 'in_progress',
        },
        {
          id: 'tsk-2',
          title: 'تست تجهیزات صوتی، نمایشگر و اینترنت پخش زنده سالن',
          assigneeName: 'امیرحسین کاظمی',
          phase: 'pre_event',
          dueDateJalali: '۱۴۰۵/۱۰/۱۶',
          priority: 'high',
          status: 'todo',
        },
        {
          id: 'tsk-3',
          title: 'هماهنگی نهایی اسلایدها و زمان‌بندی سخنرانان کلیدی',
          assigneeName: 'سارا رضایی',
          phase: 'pre_event',
          dueDateJalali: '۱۴۰۵/۱۰/۱۲',
          priority: 'medium',
          status: 'done',
        },
        {
          id: 'tsk-4',
          title: 'ارسال پیامک یادآوری نقشه سالن و زمان پذیرش ۲۴ ساعت قبل',
          assigneeName: 'پریسا نوری',
          phase: 'live_event',
          dueDateJalali: '۱۴۰۵/۱۰/۱۷',
          priority: 'medium',
          status: 'todo',
        },
      ],
      financeEntries: [
        {
          id: 'fin-1',
          kind: 'expense',
          title: 'پیش‌پرداخت اجاره سالن همایش و امکانات صوتی',
          category: 'مکان و تجهیزات',
          amountToman: 32_000_000,
          dateJalali: '۱۴۰۵/۰۹/۲۸',
          status: 'paid',
        },
        {
          id: 'fin-2',
          kind: 'expense',
          title: 'پیش‌فاکتور پذیرایی ناهار و میان‌وعده ۱۲۰ نفر',
          category: 'پذیرایی',
          amountToman: 24_500_000,
          dateJalali: '۱۴۰۵/۱۰/۰۴',
          status: 'pending',
        },
        {
          id: 'fin-3',
          kind: 'income',
          title: 'درآمد ثبت‌نام مرحله اول شرکت‌کنندگان',
          category: 'فروش بلیت و ثبت‌نام',
          amountToman: 18_900_000,
          dateJalali: '۱۴۰۵/۱۰/۰۲',
          status: 'paid',
        },
      ],
      procurementItems: [
        {
          id: 'prc-1',
          title: 'چاپ بج سینه، بند آویز و دفترچه یادداشت همایش',
          quantityLabel: '۱۳۰ پکیج',
          vendor: 'چاپخانه نقش نگار',
          estimatedToman: 9_500_000,
          actualToman: 9_200_000,
          buyerName: 'امیرحسین کاظمی',
          status: 'purchased',
          paidInFinance: false,
        },
        {
          id: 'prc-2',
          title: 'استند خوش‌آمدگویی و بنر پس‌زمینه صحنه اصلی',
          quantityLabel: '۴ عدد',
          vendor: 'کانون تبلیغاتی سپهر',
          estimatedToman: 6_800_000,
          actualToman: 6_800_000,
          buyerName: 'امیرحسین کاظمی',
          status: 'delivered',
          paidInFinance: true,
        },
        {
          id: 'prc-3',
          title: 'هدایای یادبود سخنرانان و میهمانان ویژه',
          quantityLabel: '۱۵ بسته',
          vendor: 'فروشگاه صنایع دستی ارغوان',
          estimatedToman: 7_500_000,
          actualToman: 0,
          buyerName: 'پریسا نوری',
          status: 'requested',
          paidInFinance: false,
        },
      ],
      contentItems: [
        {
          id: 'cnt-1',
          kind: 'landing',
          title: 'متن صفحه معرفی رسمی همایش سالانه',
          body: 'در همایش سالانه فناوری و محصول ۱۴۰۵، تجربه‌های واقعی ساخت سیستم‌های یکپارچه سازمانی، طراحی محصول و رشد تیم‌ها را در کنار مدیران و متخصصان مرور می‌کنیم.',
          published: true,
          updatedAtJalali: '۱۴۰۵/۰۹/۲۰',
        },
        {
          id: 'cnt-2',
          kind: 'announcement',
          title: 'اطلاعیه زمان پذیرش و پارکینگ اختصاصی میهمانان',
          body: 'پذیرش شرکت‌کنندگان از ساعت ۸:۳۰ صبح در طبقه همکف آغاز می‌شود و ظرفیت پارکینگ اختصاصی برای ثبت‌نام‌کنندگان هماهنگ شده است.',
          published: true,
          updatedAtJalali: '۱۴۰۵/۱۰/۰۳',
        },
      ],
      survey: {
        title: 'فرم نظرسنجی کیفیت برگزاری همایش ۱۴۰۵',
        isActive: true,
        thankYouMessage: 'از همراهی و ثبت دیدگاه ارزشمند شما سپاسگزاریم. گواهی حضور به ایمیل شما ارسال خواهد شد.',
        questions: [
          { id: 'sq-1', text: 'میزان رضایت کلی شما از کیفیت محتوا و سخنرانی‌ها چقدر بود؟', type: 'rating', required: true },
          { id: 'sq-2', text: 'کیفیت نظم اجرایی، پذیرش و زمان‌بندی کنداکتور را چگونه ارزیابی می‌کنید؟', type: 'rating', required: true },
          { id: 'sq-3', text: 'آیا شرکت در دوره‌های آینده را به همکاران خود پیشنهاد می‌کنید؟', type: 'yes_no', required: true },
          { id: 'sq-4', text: 'پیشنهاد شما برای موضوعات همایش بعدی چیست؟', type: 'text', required: false },
        ],
        responses: [
          {
            id: 'sr-1',
            respondentName: 'نگار فرهادی',
            rating: 5,
            comment: 'نظم پذیرش و کیفیت پنل تخصصی محصول بسیار عالی بود.',
            submittedAtJalali: '۱۴۰۵/۱۰/۱۸',
          },
          {
            id: 'sr-2',
            respondentName: 'مهدی شریفی',
            rating: 4,
            comment: 'بخش کارگاه عملی خیلی کاربردی بود؛ زمان پرسش و پاسخ می‌تواند کمی بیشتر شود.',
            submittedAtJalali: '۱۴۰۵/۱۰/۱۸',
          },
        ],
        wrapUpChecklist: [
          { id: 'wu-1', label: 'تسویه کامل تمام هزینه‌ها و فاکتورهای تدارکات برنامه', done: false },
          { id: 'wu-2', label: 'ارسال لینک فرم نظرسنجی و اسلایدها به شرکت‌کنندگان', done: true },
          { id: 'wu-3', label: 'جمع‌بندی گزارش نهایی رضایت‌سنجی و تراز مالی برنامه', done: false },
        ],
      },
    },
    {
      id: 'prg-workshop-sales',
      workspaceId,
      title: 'کارگاه عملی رشد فروش و مدیریت مشتریان',
      subtitle: 'دوره دو‌ساعته آنلاین برای تیم‌های فروش جهت استانداردسازی پیگیری مشتریان و هدف‌گذاری فصلی.',
      category: 'کارگاه آنلاین',
      status: 'planning',
      startDateJalali: '۱۴۰۵/۱۱/۰۴',
      endDateJalali: '۱۴۰۵/۱۱/۰۴',
      location: 'آنلاین — اتاق وبینار اختصاصی',
      budgetToman: 12_000_000,
      modules: buildDefaultProgramModules().map((m) =>
        m.sectionKey === 'procurement' ? { ...m, enabled: false } : m
      ),
      timeline: [
        {
          id: 'tl-w1',
          phase: 'pre_event',
          title: 'تدوین سرفصل کارگاه و بازگشایی فرم ثبت‌نام',
          dateJalali: '۱۴۰۵/۱۰/۲۰',
          timeRange: '۱۰:۰۰ تا ۱۲:۰۰',
          ownerName: 'سارا رضایی',
          done: true,
        },
        {
          id: 'tl-w2',
          phase: 'live_event',
          title: 'اجرای زنده کارگاه و حل سناریوهای واقعی فروش',
          dateJalali: '۱۴۰۵/۱۱/۰۴',
          timeRange: '۱۶:۰۰ تا ۱۸:۰۰',
          ownerName: 'امیرحسین کاظمی',
          done: false,
        },
      ],
      registrationForm: {
        formTitle: 'ثبت‌نام کارگاه عملی رشد فروش',
        description: 'ثبت‌نام رایگان برای مشتریان و اعضای تیم‌های فروش.',
        isOpen: true,
        capacity: 60,
        requiresApproval: false,
        registrationFeeToman: 0,
        openDateJalali: '۱۴۰۵/۱۰/۲۰',
        closeDateJalali: '۱۴۰۵/۱۱/۰۳',
        confirmationMessage: 'لینک ورود به جلسه آنلاین ۱ ساعت پیش از شروع ارسال می‌شود.',
        publicSlug: 'sales-growth-workshop',
        fields: [
          { id: 'wff-1', label: 'نام و نام خانوادگی', type: 'text', required: true },
          { id: 'wff-2', label: 'شماره تماس', type: 'phone', required: true },
          { id: 'wff-3', label: 'سمت شغلی', type: 'text', required: false },
        ],
      },
      audiences: [
        {
          id: 'waud-1',
          fullName: 'حسین رضوی',
          phone: '۰۹۱۲۵۵۶۶۷۷۸',
          email: 'h.razavi@saleshub.ir',
          organization: 'پخش گسترش',
          status: 'confirmed',
          paidToman: 0,
          registeredAtJalali: '۱۴۰۵/۱۰/۲۱',
        },
      ],
      teamMembers: [
        {
          id: 'wtm-1',
          fullName: 'امیرحسین کاظمی',
          role: 'مدرس و مجری',
          responsibility: 'ارائه محتوا و پاسخگویی به پرسش‌ها',
          phone: '۰۹۱۲۲۲۳۳۴۴۵',
        },
      ],
      tasks: [
        {
          id: 'wtsk-1',
          title: 'آماده‌سازی فایل ارائه و چک‌لیست قابل دانلود شرکت‌کنندگان',
          assigneeName: 'امیرحسین کاظمی',
          phase: 'pre_event',
          dueDateJalali: '۱۴۰۵/۱۱/۰۱',
          priority: 'high',
          status: 'in_progress',
        },
      ],
      financeEntries: [
        {
          id: 'wfin-1',
          kind: 'expense',
          title: 'هزینه تبلیغات معرفی کارگاه',
          category: 'تبلیغات و اطلاع‌رسانی',
          amountToman: 3_500_000,
          dateJalali: '۱۴۰۵/۱۰/۲۲',
          status: 'paid',
        },
      ],
      procurementItems: [],
      contentItems: [
        {
          id: 'wcnt-1',
          kind: 'landing',
          title: 'معرفی سرفصل‌های کارگاه رشد فروش',
          body: 'در این کارگاه نحوه طراحی فرآیند ساده پیگیری مشتریان، ثبت گزارش مالی شفاف و هدف‌گذاری ماهانه بررسی می‌شود.',
          published: true,
          updatedAtJalali: '۱۴۰۵/۱۰/۲۰',
        },
      ],
      survey: {
        title: 'نظرسنجی پایان کارگاه رشد فروش',
        isActive: false,
        thankYouMessage: 'سپاس از شرکت شما در کارگاه.',
        questions: [
          { id: 'wsq-1', text: 'میزان کاربردی بودن مطالب کارگاه را چقدر ارزیابی می‌کنید؟', type: 'rating', required: true },
        ],
        responses: [],
        wrapUpChecklist: [
          { id: 'wwu-1', label: 'ارسال ویدیوی ضبط‌شده و اسلایدها برای شرکت‌کنندگان', done: false },
        ],
      },
    },
  ];
}

export function computeProgramKpis(program: IntegratedProgram): ProgramKpiSummary {
  const totalRegistrants = program.audiences.length;
  const confirmedOrCheckedIn = program.audiences.filter(
    (a) => a.status === 'confirmed' || a.status === 'checked_in'
  ).length;
  const checkedInCount = program.audiences.filter((a) => a.status === 'checked_in').length;
  const capacity = Math.max(1, program.registrationForm.capacity);
  const capacityPercent = Math.min(100, Math.round((confirmedOrCheckedIn / capacity) * 100));

  const tasksTotal = program.tasks.length;
  const tasksDone = program.tasks.filter((t) => t.status === 'done').length;
  const tasksProgressPercent = tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : 0;

  let totalExpensesToman = 0;
  let paidExpensesToman = 0;
  let totalIncomeToman = 0;
  for (const entry of program.financeEntries) {
    if (entry.kind === 'expense') {
      totalExpensesToman += entry.amountToman;
      if (entry.status === 'paid') paidExpensesToman += entry.amountToman;
    } else {
      totalIncomeToman += entry.amountToman;
    }
  }
  const remainingBudgetToman = program.budgetToman - totalExpensesToman;
  const budgetUsedPercent =
    program.budgetToman > 0
      ? Math.min(100, Math.round((totalExpensesToman / program.budgetToman) * 100))
      : 0;

  const procurementTotal = program.procurementItems.length;
  const procurementDelivered = program.procurementItems.filter(
    (p) => p.status === 'delivered' || p.status === 'purchased'
  ).length;

  const surveyAverageRating =
    program.survey.responses.length > 0
      ? Number(
          (
            program.survey.responses.reduce((acc, r) => acc + r.rating, 0) /
            program.survey.responses.length
          ).toFixed(1)
        )
      : null;

  const activeModulesCount = program.modules.filter((m) => m.enabled).length;

  return {
    totalRegistrants,
    confirmedOrCheckedIn,
    checkedInCount,
    capacityPercent,
    tasksTotal,
    tasksDone,
    tasksProgressPercent,
    totalExpensesToman,
    paidExpensesToman,
    totalIncomeToman,
    remainingBudgetToman,
    budgetUsedPercent,
    procurementTotal,
    procurementDelivered,
    surveyAverageRating,
    activeModulesCount,
  };
}

export function createFinanceEntryFromProcurement(
  item: ProgramProcurementItem,
  dateJalali: string
): ProgramFinanceEntry {
  const amount = item.actualToman > 0 ? item.actualToman : item.estimatedToman;
  return {
    id: `fin-prc-${item.id}`,
    kind: 'expense',
    title: `خرید تدارکات: ${item.title} (${item.vendor})`,
    category: 'تدارکات و خرید',
    amountToman: amount,
    dateJalali,
    status: 'paid',
    linkedProcurementId: item.id,
  };
}

export function resolveVisibleProgramSections(
  program: IntegratedProgram
): ProgramSectionKey[] {
  const enabledDynamic = program.modules
    .filter((m) => m.enabled)
    .map((m) => m.sectionKey);
  return ['overview', ...enabledDynamic, 'modules'];
}

export function getProgramStatusPresentation(status: ProgramLifecycleStatus): {
  label: string;
  tone: 'neutral' | 'success' | 'info' | 'warning';
} {
  switch (status) {
    case 'planning':
      return { label: 'در حال برنامه‌ریزی', tone: 'neutral' };
    case 'registration_open':
      return { label: 'ثبت‌نام فعال', tone: 'success' };
    case 'in_progress':
      return { label: 'در حال برگزاری', tone: 'info' };
    case 'completed':
      return { label: 'پایان‌یافته', tone: 'warning' };
  }
}
