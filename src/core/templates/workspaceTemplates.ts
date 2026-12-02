export type ModuleCapabilityTier = 'simple' | 'standard' | 'advanced';

export interface ModuleCapabilityOption {
  key: string;
  label: string;
  minTier: ModuleCapabilityTier;
}

export interface WorkspaceModuleProfile {
  tier: ModuleCapabilityTier;
  enabledCapabilities: string[];
}

export interface WorkspaceTemplateDefinition {
  id: 'event_program' | 'lean_sales_goals' | 'commerce_full' | 'org_projects' | 'custom';
  titleFa: string;
  subtitleFa: string;
  audienceTagFa: string;
  moduleKeys: string[];
  moduleProfiles: Record<string, WorkspaceModuleProfile>;
  highlightsFa: string[];
}

const TIER_RANK: Record<ModuleCapabilityTier, number> = {
  simple: 1,
  standard: 2,
  advanced: 3,
};

export const MODULE_CAPABILITY_CATALOG: Record<string, ModuleCapabilityOption[]> = {
  crm: [
    { key: 'contacts', label: 'دفترچه مخاطبان و مشتریان', minTier: 'simple' },
    { key: 'followups', label: 'پیگیری و یادداشت تماس', minTier: 'simple' },
    { key: 'leads', label: 'مدیریت سرنخ‌های فروش', minTier: 'standard' },
    { key: 'pipeline', label: 'قیف و مراحل فرصت‌های فروش', minTier: 'standard' },
    { key: 'proposals', label: 'پیش‌فاکتور و پیشنهاد قیمت', minTier: 'advanced' },
    { key: 'segments', label: 'بخش‌بندی پویا و پیش‌بینی فروش', minTier: 'advanced' },
  ],
  finance: [
    { key: 'income_expense', label: 'ثبت درآمد و هزینه ساده', minTier: 'simple' },
    { key: 'payments', label: 'پیگیری پرداختی‌ها و رسیدها', minTier: 'simple' },
    { key: 'budgets', label: 'بودجه‌بندی و کنترل سقف هزینه', minTier: 'standard' },
    { key: 'invoices', label: 'صورت‌حساب و تسویه طرف‌حساب', minTier: 'standard' },
    { key: 'ledger', label: 'دفتر کل، مراکز هزینه و گزارش سود و زیان', minTier: 'advanced' },
  ],
  forms: [
    { key: 'builder', label: 'طراحی فرم و فیلدهای دلخواه', minTier: 'simple' },
    { key: 'registration', label: 'فرم ثبت‌نام عمومی و ظرفیت', minTier: 'simple' },
    { key: 'approvals', label: 'تأیید دستی و لیست انتظار', minTier: 'standard' },
    { key: 'payments', label: 'دریافت هزینه ثبت‌نام و رسید', minTier: 'advanced' },
  ],
  events: [
    { key: 'agenda', label: 'کنداکتور و خط زمانی اجرا', minTier: 'simple' },
    { key: 'attendees', label: 'مدیریت مخاطبان و حضور و غیاب', minTier: 'simple' },
    { key: 'program_hub', label: 'میز یکپارچه برنامه (مالی، خرید، کارها)', minTier: 'standard' },
    { key: 'multi_track', label: 'چندسالنه و مدیریت سخنرانان پیشرفته', minTier: 'advanced' },
  ],
  tasks: [
    { key: 'checklist', label: 'لیست کارها و مسئول انجام', minTier: 'simple' },
    { key: 'kanban', label: 'تابلو وضعیت و سررسید شمسی', minTier: 'standard' },
    { key: 'dependencies', label: 'وابستگی کارها و زمان‌سنجی', minTier: 'advanced' },
  ],
  goals: [
    { key: 'targets', label: 'تعریف اهداف دوره‌ای و درصد پیشرفت', minTier: 'simple' },
    { key: 'key_results', label: 'شاخص‌های کلیدی قابل اندازه‌گیری', minTier: 'standard' },
    { key: 'alignment', label: 'هم‌راستایی اهداف تیمی و سازمانی', minTier: 'advanced' },
  ],
  procurement: [
    { key: 'shopping_list', label: 'فهرست خرید و تدارکات برنامه', minTier: 'simple' },
    { key: 'vendors', label: 'مقایسه تأمین‌کنندگان و استعلام قیمت', minTier: 'standard' },
    { key: 'three_way_match', label: 'تطبیق سفارش، رسید کالا و مالی', minTier: 'advanced' },
  ],
  surveys: [
    { key: 'feedback_form', label: 'فرم نظرسنجی پایان برنامه', minTier: 'simple' },
    { key: 'analytics', label: 'تحلیل امتیاز رضایت و نمودارها', minTier: 'standard' },
    { key: 'branching', label: 'منطق شرطی و گزارش مقایسه‌ای', minTier: 'advanced' },
  ],
  content: [
    { key: 'announcements', label: 'اطلاعیه‌ها و متن معرفی برنامه', minTier: 'simple' },
    { key: 'editorial_calendar', label: 'تقویم انتشار و مراحل بازبینی', minTier: 'standard' },
    { key: 'multi_channel', label: 'مدیریت چندکاناله و آرشیو رسانه', minTier: 'advanced' },
  ],
  hrm: [
    { key: 'directory', label: 'پرونده کارکنان و ساختار واحدها', minTier: 'simple' },
    { key: 'attendance_leave', label: 'حضور و غیاب و مرخصی', minTier: 'standard' },
    { key: 'contracts_perf', label: 'قراردادها، جذب و ارزیابی عملکرد', minTier: 'advanced' },
  ],
  projects: [
    { key: 'milestones', label: 'برنامه زمان‌بندی و نقاط عطف', minTier: 'simple' },
    { key: 'portfolio', label: 'مدیریت سبد پروژه و ریسک‌ها', minTier: 'standard' },
    { key: 'resource_plan', label: 'ظرفیت‌سنجی منابع و بودجه پروژه', minTier: 'advanced' },
  ],
};

export function getCapabilitiesForModule(moduleKey: string): ModuleCapabilityOption[] {
  return (
    MODULE_CAPABILITY_CATALOG[moduleKey] ?? [
      { key: 'core_records', label: 'ثبت و مدیریت رکوردهای پایه', minTier: 'simple' },
      { key: 'team_collab', label: 'همکاری تیمی و پیگیری وضعیت', minTier: 'standard' },
      { key: 'advanced_reports', label: 'گزارش‌های تحلیلی و اتوماسیون', minTier: 'advanced' },
    ]
  );
}

export function getDefaultModuleProfile(
  moduleKey: string,
  tier: ModuleCapabilityTier = 'standard'
): WorkspaceModuleProfile {
  const rank = TIER_RANK[tier];
  const caps = getCapabilitiesForModule(moduleKey)
    .filter((c) => TIER_RANK[c.minTier] <= rank)
    .map((c) => c.key);
  return {
    tier,
    enabledCapabilities: caps,
  };
}

export function getTierPresentation(tier: ModuleCapabilityTier): {
  label: string;
  description: string;
  tone: 'success' | 'info' | 'warning';
} {
  if (tier === 'simple') {
    return {
      label: 'ساده و سبک',
      description: 'فقط ابزارهای ضروری و روزمره بدون پیچیدگی اضافه',
      tone: 'success',
    };
  }
  if (tier === 'standard') {
    return {
      label: 'استاندارد',
      description: 'تعادل کامل بین سادگی و امکانات عملیاتی تیم',
      tone: 'info',
    };
  }
  return {
    label: 'پیشرفته',
    description: 'تمام امکانات تخصصی، گزارش‌گیری و کنترل‌های عمیق',
    tone: 'warning',
  };
}

export const WORKSPACE_TEMPLATES: WorkspaceTemplateDefinition[] = [
  {
    id: 'event_program',
    titleFa: 'برگزاری رویداد و برنامه یکپارچه',
    subtitleFa: 'میز عملیات کامل رویداد شامل فرم ثبت‌نام، مخاطبان، کارها، تدارکات، مالی، کنداکتور و نظرسنجی در یک محیط.',
    audienceTagFa: 'تیم‌های اجرایی و رویداد',
    moduleKeys: ['events', 'forms', 'tasks', 'finance', 'procurement', 'surveys', 'content', 'calendar'],
    moduleProfiles: {
      events: getDefaultModuleProfile('events', 'advanced'),
      forms: getDefaultModuleProfile('forms', 'standard'),
      tasks: getDefaultModuleProfile('tasks', 'standard'),
      finance: getDefaultModuleProfile('finance', 'standard'),
      procurement: getDefaultModuleProfile('procurement', 'simple'),
      surveys: getDefaultModuleProfile('surveys', 'standard'),
      content: getDefaultModuleProfile('content', 'simple'),
    },
    highlightsFa: [
      'میز یکپارچه برنامه با سایدبار اختصاصی',
      'فرم ثبت‌نام + لیست مخاطبان و اعضا',
      'بودجه، لیست خریدها، پرداخت‌ها و نظرسنجی پایان برنامه',
    ],
  },
  {
    id: 'lean_sales_goals',
    titleFa: 'تیم فروش سبک، مالی ساده و اهداف',
    subtitleFa: 'مناسب گروه‌هایی که فقط بخش‌های ضروری ارتباط با مشتری، ثبت درآمد/هزینه ساده و پیگیری اهداف را می‌خواهند.',
    audienceTagFa: 'تیم‌های کوچک و استارتاپ‌ها',
    moduleKeys: ['crm', 'finance', 'goals', 'tasks', 'notes'],
    moduleProfiles: {
      crm: getDefaultModuleProfile('crm', 'simple'),
      finance: getDefaultModuleProfile('finance', 'simple'),
      goals: getDefaultModuleProfile('goals', 'standard'),
      tasks: getDefaultModuleProfile('tasks', 'simple'),
    },
    highlightsFa: [
      'ارتباط با مشتریان در حالت ساده (مخاطبان و پیگیری)',
      'مالی در حالت سبک (درآمد، هزینه و پرداختی‌ها)',
      'اهداف تیمی بدون شلوغی ماژول‌های اضافه',
    ],
  },
  {
    id: 'commerce_full',
    titleFa: 'فروشگاه، انبار و عملیات تجاری',
    subtitleFa: 'چیدمان کامل برای فروش، صدور فاکتور، کاتالوگ محصولات، انبارداری و ارتباط با مشتریان.',
    audienceTagFa: 'کسب‌وکارهای فروش و پخش',
    moduleKeys: ['sales', 'catalog', 'inventory', 'parties', 'finance', 'crm', 'store-cms', 'reports-bi'],
    moduleProfiles: {
      crm: getDefaultModuleProfile('crm', 'standard'),
      finance: getDefaultModuleProfile('finance', 'advanced'),
    },
    highlightsFa: [
      'فروش، پیش‌فاکتور و پرتال همکاران',
      'انبارداری، کاردکس و کاتالوگ قیمت‌گذاری',
      'مالی پیشرفته و گزارش‌های تحلیلی',
    ],
  },
  {
    id: 'org_projects',
    titleFa: 'مدیریت پروژه، تیم و منابع انسانی',
    subtitleFa: 'ساختار منظم برای تیم‌های محصول، پروژه و عملیات سازمانی با تمرکز بر تحویل و پیگیری.',
    audienceTagFa: 'سازمان‌ها و تیم‌های اجرایی',
    moduleKeys: ['projects', 'tasks', 'hrm', 'meetings', 'calendar', 'goals', 'finance'],
    moduleProfiles: {
      projects: getDefaultModuleProfile('projects', 'advanced'),
      tasks: getDefaultModuleProfile('tasks', 'standard'),
      hrm: getDefaultModuleProfile('hrm', 'standard'),
      goals: getDefaultModuleProfile('goals', 'standard'),
      finance: getDefaultModuleProfile('finance', 'standard'),
    },
    highlightsFa: [
      'پروژه‌ها، وظایف و جلسات هماهنگ',
      'پرونده کارکنان، حضور و مرخصی',
      'پایش اهداف و بودجه پروژه‌ها',
    ],
  },
  {
    id: 'custom',
    titleFa: 'چیدمان سفارشی',
    subtitleFa: 'شروع با حداقل ماژول‌های پایه و انتخاب دقیق ابزارها و سطح امکانات متناسب با نیاز تیم شما.',
    audienceTagFa: 'انعطاف کامل',
    moduleKeys: ['projects', 'tasks', 'notes'],
    moduleProfiles: {
      projects: getDefaultModuleProfile('projects', 'simple'),
      tasks: getDefaultModuleProfile('tasks', 'simple'),
    },
    highlightsFa: [
      'شروع خلوت و بدون پیچیدگی',
      'امکان تنظیم حالت ساده یا پیشرفته برای هر ماژول',
      'افزودن یا حذف ماژول‌ها در هر زمان',
    ],
  },
];

export function resolveWorkspaceTemplateById(
  templateId: WorkspaceTemplateDefinition['id']
): WorkspaceTemplateDefinition {
  return WORKSPACE_TEMPLATES.find((t) => t.id === templateId) ?? WORKSPACE_TEMPLATES[0];
}

export function resolveTemplateEntitledModules(
  templateId: WorkspaceTemplateDefinition['id'],
  entitledModuleKeys: string[]
): {
  activatedKeys: string[];
  excludedKeys: string[];
  profiles: Record<string, WorkspaceModuleProfile>;
} {
  const tpl = resolveWorkspaceTemplateById(templateId);
  const entitledSet = new Set(entitledModuleKeys);
  const activatedKeys = tpl.moduleKeys.filter((k) => entitledSet.has(k));
  const excludedKeys = tpl.moduleKeys.filter((k) => !entitledSet.has(k));
  const profiles: Record<string, WorkspaceModuleProfile> = {};
  for (const key of activatedKeys) {
    profiles[key] = tpl.moduleProfiles[key] ?? getDefaultModuleProfile(key, 'standard');
  }
  return {
    activatedKeys: activatedKeys.length > 0 ? activatedKeys : entitledModuleKeys.slice(0, 3),
    excludedKeys,
    profiles,
  };
}
