import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Boxes,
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
  FolderOpen,
  GitBranch,
  Globe,
  Handshake,
  Info,
  Layers,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  ReceiptText,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Target,
  Trophy,
  UserCheck,
  Users,
  Video,
  Wallet,
} from 'lucide-react';
import { ButtonSizeScopeContext } from '../ui/Button';
import { Tooltip } from '../ui/Tooltip';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  meta?: React.ReactNode;
  eyebrow?: string;
  icon?: React.ReactNode;
  tabs?: React.ReactNode;
  backTo?: string;
  backLabel?: string;
  onBack?: () => void;
}

type ModuleAccent = 'blue' | 'teal' | 'amber' | 'violet' | 'coral' | 'indigo' | 'sky';

const DYNAMIC_DOMAIN_ACCENT = {
  tile: 'text-white shadow-[0_6px_16px_-6px_var(--tadbir-accent-shadow)]',
  eyebrow: 'text-[var(--tadbir-primary-text)]',
};

const MODULE_ACCENT_STYLES: Record<ModuleAccent, { tile: string; eyebrow: string }> = {
  blue: DYNAMIC_DOMAIN_ACCENT,
  teal: DYNAMIC_DOMAIN_ACCENT,
  amber: DYNAMIC_DOMAIN_ACCENT,
  violet: DYNAMIC_DOMAIN_ACCENT,
  coral: DYNAMIC_DOMAIN_ACCENT,
  indigo: DYNAMIC_DOMAIN_ACCENT,
  sky: DYNAMIC_DOMAIN_ACCENT,
};

function resolveRoutePresentation(
  pathname: string
): { eyebrow: string; icon: React.ReactNode; accent: ModuleAccent } {
  if (pathname === '/' || pathname === '/dashboard') {
    return {
      eyebrow: 'خانه فضای کاری',
      icon: <LayoutDashboard className="w-5 h-5" />,
      accent: 'blue',
    };
  }
  if (pathname.startsWith('/notifications')) {
    return {
      eyebrow: 'اعلان‌ها و هشدارها',
      icon: <Bell className="w-5 h-5" />,
      accent: 'coral',
    };
  }
  if (pathname.startsWith('/projects')) {
    return {
      eyebrow: 'پروژه‌ها و برنامه‌ریزی',
      icon: <FolderKanban className="w-5 h-5" />,
      accent: 'blue',
    };
  }
  if (pathname.startsWith('/tasks')) {
    return {
      eyebrow: 'کارتابل وظایف',
      icon: <ClipboardList className="w-5 h-5" />,
      accent: 'blue',
    };
  }
  if (pathname.startsWith('/calendar')) {
    return {
      eyebrow: 'تقویم و زمان‌بندی',
      icon: <CalendarDays className="w-5 h-5" />,
      accent: 'teal',
    };
  }
  if (pathname.startsWith('/meetings')) {
    return {
      eyebrow: 'جلسات و مصوبات',
      icon: <Video className="w-5 h-5" />,
      accent: 'indigo',
    };
  }
  if (pathname.startsWith('/goals')) {
    return {
      eyebrow: 'اهداف و نتایج کلیدی',
      icon: <Target className="w-5 h-5" />,
      accent: 'blue',
    };
  }
  if (pathname.startsWith('/habits')) {
    return {
      eyebrow: 'عادت‌ها و پایش روزانه',
      icon: <Flame className="w-5 h-5" />,
      accent: 'amber',
    };
  }
  if (pathname.startsWith('/notes')) {
    return {
      eyebrow: 'یادداشت‌ها و پایگاه دانش',
      icon: <BookOpen className="w-5 h-5" />,
      accent: 'teal',
    };
  }
  if (pathname.startsWith('/dam')) {
    return {
      eyebrow: 'دارایی‌های دیجیتال',
      icon: <FileImage className="w-5 h-5" />,
      accent: 'sky',
    };
  }
  if (pathname.startsWith('/content')) {
    return {
      eyebrow: 'عملیات و تقویم محتوا',
      icon: <FileText className="w-5 h-5" />,
      accent: 'violet',
    };
  }
  if (pathname.startsWith('/chat')) {
    return {
      eyebrow: 'گفتگو و همکاری تیمی',
      icon: <MessageSquare className="w-5 h-5" />,
      accent: 'blue',
    };
  }
  if (pathname.startsWith('/operational-records')) {
    return {
      eyebrow: 'سوابق عملیاتی',
      icon: <FolderCog className="w-5 h-5" />,
      accent: 'indigo',
    };
  }
  if (pathname.startsWith('/procurement')) {
    return {
      eyebrow: 'تدارکات و خرید',
      icon: <ShoppingCart className="w-5 h-5" />,
      accent: 'teal',
    };
  }
  if (pathname.startsWith('/sales')) {
    return {
      eyebrow: 'فروش و صدور فاکتور',
      icon: <ReceiptText className="w-5 h-5" />,
      accent: 'blue',
    };
  }
  if (pathname.startsWith('/pricing')) {
    return {
      eyebrow: 'قیمت‌گذاری و فهرست تعرفه‌ها',
      icon: <Tag className="w-5 h-5" />,
      accent: 'teal',
    };
  }
  if (
    pathname.startsWith('/products') ||
    pathname.startsWith('/categories') ||
    pathname.startsWith('/inventory')
  ) {
    return {
      eyebrow: 'فهرست کالا و انبارها',
      icon: <Boxes className="w-5 h-5" />,
      accent: 'teal',
    };
  }
  if (pathname.startsWith('/cms')) {
    return {
      eyebrow: 'مدیریت صفحات وب‌سایت',
      icon: <Globe className="w-5 h-5" />,
      accent: 'violet',
    };
  }
  if (pathname.startsWith('/media')) {
    return {
      eyebrow: 'کتابخانه فایل‌ها و رسانه',
      icon: <FolderOpen className="w-5 h-5" />,
      accent: 'coral',
    };
  }
  if (pathname.startsWith('/purchasing')) {
    return {
      eyebrow: 'خرید و تأمین کالا',
      icon: <ShoppingBag className="w-5 h-5" />,
      accent: 'teal',
    };
  }
  if (pathname.startsWith('/finance')) {
    return {
      eyebrow: 'مالی و حسابداری',
      icon: <Wallet className="w-5 h-5" />,
      accent: 'amber',
    };
  }
  if (pathname.startsWith('/parties')) {
    return {
      eyebrow: 'اشخاص، مشتریان و تأمین‌کنندگان',
      icon: <Users className="w-5 h-5" />,
      accent: 'sky',
    };
  }
  if (pathname.startsWith('/reports')) {
    return {
      eyebrow: 'گزارش‌ها و تحلیل عملکرد',
      icon: <BarChart3 className="w-5 h-5" />,
      accent: 'indigo',
    };
  }
  if (pathname.startsWith('/operations')) {
    return {
      eyebrow: 'عملیات، کنترل و خودکارسازی',
      icon: <Bot className="w-5 h-5" />,
      accent: 'coral',
    };
  }
  if (pathname.startsWith('/settings/roles')) {
    return {
      eyebrow: 'کنترل دسترسی و نقش‌ها',
      icon: <ShieldCheck className="w-5 h-5" />,
      accent: 'indigo',
    };
  }
  if (pathname.startsWith('/settings')) {
    return {
      eyebrow: 'تنظیمات و مدیریت تیم',
      icon: <Settings className="w-5 h-5" />,
      accent: 'indigo',
    };
  }
  if (
    pathname.startsWith('/workspaces') ||
    pathname.startsWith('/personal') ||
    pathname.startsWith('/account')
  ) {
    return {
      eyebrow: 'فضاهای کاری و حساب کاربری',
      icon: <Layers className="w-5 h-5" />,
      accent: 'blue',
    };
  }
  if (pathname.startsWith('/organizations') || pathname.startsWith('/invitations')) {
    return {
      eyebrow: 'مدیریت سازمان‌ها و عضویت',
      icon: <Building2 className="w-5 h-5" />,
      accent: 'indigo',
    };
  }
  if (
    pathname.startsWith('/billing') ||
    pathname.startsWith('/inbox') ||
    pathname.startsWith('/messages') ||
    pathname.startsWith('/support')
  ) {
    return {
      eyebrow: 'اشتراک، اقدامات و خدمات حساب',
      icon: <CreditCard className="w-5 h-5" />,
      accent: 'teal',
    };
  }
  if (pathname.startsWith('/forms')) {
    return {
      eyebrow: 'فرم‌ساز و دریافت اطلاعات',
      icon: <ClipboardList className="w-5 h-5" />,
      accent: 'blue',
    };
  }
  if (pathname.startsWith('/registrations')) {
    return {
      eyebrow: 'ثبت‌نام‌ها و تیم‌ها',
      icon: <UserCheck className="w-5 h-5" />,
      accent: 'sky',
    };
  }
  if (pathname.startsWith('/surveys')) {
    return {
      eyebrow: 'نظرسنجی و تحلیل نتایج',
      icon: <BarChart3 className="w-5 h-5" />,
      accent: 'indigo',
    };
  }
  if (pathname.startsWith('/events')) {
    return {
      eyebrow: 'مدیریت رویدادها',
      icon: <CalendarDays className="w-5 h-5" />,
      accent: 'teal',
    };
  }
  if (pathname.startsWith('/competitions')) {
    return {
      eyebrow: 'مسابقات و داوری',
      icon: <Trophy className="w-5 h-5" />,
      accent: 'amber',
    };
  }
  if (pathname.startsWith('/challenges')) {
    return {
      eyebrow: 'چالش‌ها و پیگیری پیشرفت',
      icon: <Target className="w-5 h-5" />,
      accent: 'violet',
    };
  }
  if (pathname.startsWith('/campaigns')) {
    return {
      eyebrow: 'مدیریت کمپین‌ها',
      icon: <Megaphone className="w-5 h-5" />,
      accent: 'coral',
    };
  }
  if (pathname.startsWith('/crm')) {
    return {
      eyebrow: 'ارتباط با مشتریان',
      icon: <Handshake className="w-5 h-5" />,
      accent: 'blue',
    };
  }
  if (pathname.startsWith('/hrm')) {
    return {
      eyebrow: 'منابع انسانی',
      icon: <Briefcase className="w-5 h-5" />,
      accent: 'violet',
    };
  }
  if (pathname.startsWith('/workflows')) {
    return {
      eyebrow: 'گردش کار و تأییدها',
      icon: <GitBranch className="w-5 h-5" />,
      accent: 'indigo',
    };
  }
  if (pathname.startsWith('/platform')) {
    return {
      eyebrow: 'مدیریت سراسری پلتفرم',
      icon: <ShieldCheck className="w-5 h-5" />,
      accent: 'amber',
    };
  }
  return {
    eyebrow: 'OceanHub',
    icon: <LayoutDashboard className="w-5 h-5" />,
    accent: 'blue',
  };
}

/**
 * Compact Floating Bento PageHeader — moves verbose page descriptions into an
 * accessible Info tooltip beside the title to keep every screen clean and focused.
 */
export function PageHeader({
  title,
  subtitle,
  actions,
  meta,
  eyebrow,
  icon,
  tabs,
  backTo,
  backLabel = 'بازگشت به فهرست',
  onBack,
}: PageHeaderProps) {
  const { pathname } = useLocation();
  const auto = resolveRoutePresentation(pathname);
  const accentStyle = MODULE_ACCENT_STYLES[auto.accent];

  const backControlClass =
    'no-print group/back inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-primary-text)] bg-[var(--tadbir-glass-subtle)] hover:bg-[var(--tadbir-surface-hover)] px-3.5 py-1.5 rounded-full transition-all duration-150 active:scale-[0.98] cursor-pointer';

  return (
    <header className="relative z-20 overflow-visible rounded-[18px] bg-[var(--tadbir-glass-surface)] backdrop-blur-xl border border-[var(--tadbir-glass-border)] px-5 py-4 sm:px-6 sm:py-5 shadow-[var(--tadbir-shadow-card)]">
      {/* Whisper-soft domain gradient wash clipped cleanly inside header card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[18px] overflow-hidden"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 48% 120% at 96% 0%, var(--tadbir-accent-wash), transparent 72%)',
          }}
        />
      </div>

      <div className="relative space-y-3.5">
        {/* Dedicated top-right capsule back navigation row */}
        {(backTo || onBack) && (
          <div className="flex items-center">
            {backTo ? (
              <Link to={backTo} className={backControlClass}>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover/back:translate-x-0.5" />
                <span>{backLabel}</span>
              </Link>
            ) : (
              <button type="button" onClick={onBack} className={backControlClass}>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover/back:translate-x-0.5" />
                <span>{backLabel}</span>
              </button>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              style={{
                background:
                  'linear-gradient(135deg, var(--tadbir-accent-from) 0%, var(--tadbir-accent-to) 100%)',
              }}
              className={`hidden sm:flex w-11 h-11 rounded-[14px] items-center justify-center shrink-0 ${accentStyle.tile}`}
            >
              {icon ?? auto.icon}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px]">
                <span className={`font-semibold ${accentStyle.eyebrow}`}>
                  {eyebrow ?? auto.eyebrow}
                </span>
                {meta && (
                  <>
                    <span aria-hidden="true" className="text-[var(--tadbir-border-strong)]">
                      ·
                    </span>
                    <span className="text-[var(--tadbir-text-muted)]">{meta}</span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2 mt-0.5">
                <h1 className="text-[19px] sm:text-[23px] font-bold tracking-[-0.02em] text-[var(--tadbir-text-primary)] leading-snug text-balance">
                  {title}
                </h1>

                {subtitle && (
                  <Tooltip content={subtitle} side="bottom">
                    <button
                      type="button"
                      aria-label="توضیحات این بخش"
                      className="w-7 h-7 rounded-full text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-primary-text)] hover:bg-[var(--tadbir-primary-subtle)] flex items-center justify-center transition-colors duration-[120ms] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
                    >
                      <Info className="w-4 h-4" />
                    </button>
                  </Tooltip>
                )}
              </div>
            </div>
          </div>

          {actions && (
            <ButtonSizeScopeContext.Provider value="md">
              <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                {actions}
              </div>
            </ButtonSizeScopeContext.Provider>
          )}
        </div>

        {tabs && (
          <div className="pt-3 border-t border-[var(--tadbir-border-subtle)]/70">
            {tabs}
          </div>
        )}
      </div>
    </header>
  );
}
