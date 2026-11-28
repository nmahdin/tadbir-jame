import React, { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Bot,
  Boxes,
  Briefcase,
  Building2,
  CalendarDays,
  ClipboardList,
  CreditCard,
  FolderOpen,
  GitBranch,
  Globe,
  Handshake,
  Info,
  Layers,
  LayoutDashboard,
  Megaphone,
  ReceiptText,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Target,
  Trophy,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { ButtonSizeScopeContext } from '../ui/Button';
import { POPOVER_TRANSITION } from '../ui/motionPresets';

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

const MODULE_ACCENT_STYLES: Record<
  ModuleAccent,
  { tile: string; eyebrow: string; wash: string }
> = {
  blue: {
    tile: 'bg-gradient-to-br from-[#3B82F6] to-[#2563EB] text-white shadow-[0_6px_14px_-6px_rgba(37,99,235,0.45)]',
    eyebrow: 'text-[#2563EB] dark:text-blue-400',
    wash: 'from-[#2563EB]/[0.07] via-[#60A5FA]/[0.03] to-transparent dark:from-blue-500/[0.12] dark:via-blue-400/[0.04]',
  },
  teal: {
    tile: 'bg-gradient-to-br from-[#14B8A6] to-[#0D9488] text-white shadow-[0_6px_14px_-6px_rgba(13,148,136,0.42)]',
    eyebrow: 'text-[#0D9488] dark:text-teal-400',
    wash: 'from-[#0D9488]/[0.08] via-[#2DD4BF]/[0.03] to-transparent dark:from-teal-500/[0.12] dark:via-teal-400/[0.04]',
  },
  amber: {
    tile: 'bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white shadow-[0_6px_14px_-6px_rgba(217,119,6,0.42)]',
    eyebrow: 'text-[#B45309] dark:text-amber-400',
    wash: 'from-[#D97706]/[0.08] via-[#FBBF24]/[0.03] to-transparent dark:from-amber-500/[0.12] dark:via-amber-400/[0.04]',
  },
  violet: {
    tile: 'bg-gradient-to-br from-[#8B5CF6] to-[#7C3AED] text-white shadow-[0_6px_14px_-6px_rgba(124,58,237,0.42)]',
    eyebrow: 'text-[#7C3AED] dark:text-violet-400',
    wash: 'from-[#7C3AED]/[0.08] via-[#A78BFA]/[0.03] to-transparent dark:from-violet-500/[0.14] dark:via-violet-400/[0.05]',
  },
  coral: {
    tile: 'bg-gradient-to-br from-[#FB7185] to-[#E11D48] text-white shadow-[0_6px_14px_-6px_rgba(225,29,72,0.4)]',
    eyebrow: 'text-[#E11D48] dark:text-rose-400',
    wash: 'from-[#E11D48]/[0.07] via-[#FB7185]/[0.03] to-transparent dark:from-rose-500/[0.12] dark:via-rose-400/[0.04]',
  },
  indigo: {
    tile: 'bg-gradient-to-br from-[#6366F1] to-[#4F46E5] text-white shadow-[0_6px_14px_-6px_rgba(79,70,229,0.42)]',
    eyebrow: 'text-[#4F46E5] dark:text-indigo-400',
    wash: 'from-[#4F46E5]/[0.08] via-[#818CF8]/[0.03] to-transparent dark:from-indigo-500/[0.13] dark:via-indigo-400/[0.04]',
  },
  sky: {
    tile: 'bg-gradient-to-br from-[#0EA5E9] to-[#0284C7] text-white shadow-[0_6px_14px_-6px_rgba(2,132,199,0.42)]',
    eyebrow: 'text-[#0284C7] dark:text-sky-400',
    wash: 'from-[#0284C7]/[0.08] via-[#38BDF8]/[0.03] to-transparent dark:from-sky-500/[0.12] dark:via-sky-400/[0.04]',
  },
};

function resolveRoutePresentation(
  pathname: string
): { eyebrow: string; icon: React.ReactNode; accent: ModuleAccent } {
  if (pathname === '/') {
    return {
      eyebrow: 'نمای عملیاتی وودزی تویز',
      icon: <LayoutDashboard className="w-5 h-5" />,
      accent: 'blue',
    };
  }
  if (pathname.startsWith('/notifications')) {
    return {
      eyebrow: 'اعلان‌ها و هشدارهای سامانه',
      icon: <Bell className="w-5 h-5" />,
      accent: 'coral',
    };
  }
  if (pathname.startsWith('/sales')) {
    return {
      eyebrow: 'مدیریت فروش و صدور فاکتور',
      icon: <ReceiptText className="w-5 h-5" />,
      accent: 'blue',
    };
  }
  if (pathname.startsWith('/pricing')) {
    return {
      eyebrow: 'موتور قیمت‌گذاری و لیست‌های تعرفه',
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
      eyebrow: 'کاتالوگ کالا و مدیریت انبارها',
      icon: <Boxes className="w-5 h-5" />,
      accent: 'teal',
    };
  }
  if (pathname.startsWith('/cms')) {
    return {
      eyebrow: 'مدیریت محتوای سایت woodsytoys.ir',
      icon: <Globe className="w-5 h-5" />,
      accent: 'violet',
    };
  }
  if (pathname.startsWith('/media')) {
    return {
      eyebrow: 'کتابخانه مرکزی فایل‌ها و رسانه',
      icon: <FolderOpen className="w-5 h-5" />,
      accent: 'coral',
    };
  }
  if (pathname.startsWith('/purchasing')) {
    return {
      eyebrow: 'تأمین کالا و کارگاه‌های تولیدی',
      icon: <ShoppingBag className="w-5 h-5" />,
      accent: 'teal',
    };
  }
  if (pathname.startsWith('/finance')) {
    return {
      eyebrow: 'خزانه‌داری، حساب‌ها و تراکنش‌ها',
      icon: <Wallet className="w-5 h-5" />,
      accent: 'amber',
    };
  }
  if (pathname.startsWith('/parties')) {
    return {
      eyebrow: 'مشتریان، همکاران و تأمین‌کنندگان',
      icon: <Users className="w-5 h-5" />,
      accent: 'sky',
    };
  }
  if (pathname.startsWith('/reports')) {
    return {
      eyebrow: 'تحلیل و هوش تجاری وودزی تویز',
      icon: <BarChart3 className="w-5 h-5" />,
      accent: 'indigo',
    };
  }
  if (pathname.startsWith('/operations')) {
    return {
      eyebrow: 'عملیات هوشمند، مغایرت و اتوماسیون',
      icon: <Bot className="w-5 h-5" />,
      accent: 'coral',
    };
  }
  if (pathname.startsWith('/settings/roles')) {
    return {
      eyebrow: 'کنترل دسترسی و امنیت سازمانی',
      icon: <ShieldCheck className="w-5 h-5" />,
      accent: 'indigo',
    };
  }
  if (pathname.startsWith('/settings')) {
    return {
      eyebrow: 'پیکربندی سامانه و تیم مدیریت',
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
      eyebrow: 'اشتراک، صورت‌حساب و خدمات هسته',
      icon: <CreditCard className="w-5 h-5" />,
      accent: 'teal',
    };
  }
  if (pathname.startsWith('/forms')) {
    return {
      eyebrow: 'ماژول فرم‌ساز (Forms)',
      icon: <ClipboardList className="w-5 h-5" />,
      accent: 'blue',
    };
  }
  if (pathname.startsWith('/registrations')) {
    return {
      eyebrow: 'سیستم ثبت‌نام و تیم‌ها',
      icon: <UserCheck className="w-5 h-5" />,
      accent: 'sky',
    };
  }
  if (pathname.startsWith('/surveys')) {
    return {
      eyebrow: 'نظرسنجی و تحلیل آمار',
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
      eyebrow: 'مدیریت مسابقات و داوری',
      icon: <Trophy className="w-5 h-5" />,
      accent: 'amber',
    };
  }
  if (pathname.startsWith('/challenges')) {
    return {
      eyebrow: 'مدیریت چالش‌ها و پیشرفت',
      icon: <Target className="w-5 h-5" />,
      accent: 'violet',
    };
  }
  if (pathname.startsWith('/campaigns')) {
    return {
      eyebrow: 'مدیریت کمپین‌ها (Campaigns)',
      icon: <Megaphone className="w-5 h-5" />,
      accent: 'coral',
    };
  }
  if (pathname.startsWith('/crm')) {
    return {
      eyebrow: 'مدیریت ارتباط با مشتریان (CRM)',
      icon: <Handshake className="w-5 h-5" />,
      accent: 'teal',
    };
  }
  if (pathname.startsWith('/hrm')) {
    return {
      eyebrow: 'مدیریت منابع انسانی (HRM)',
      icon: <Briefcase className="w-5 h-5" />,
      accent: 'violet',
    };
  }
  if (pathname.startsWith('/workflows')) {
    return {
      eyebrow: 'موتور فرآیند و گردش کار (Workflows)',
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
    eyebrow: 'سامانه یکپارچه تدبیر جامع',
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
  const tooltipId = useId();
  const tooltipWrapRef = useRef<HTMLDivElement>(null);
  const [tooltipHovered, setTooltipHovered] = useState(false);
  const [tooltipPinned, setTooltipPinned] = useState(false);
  const tooltipOpen = tooltipHovered || tooltipPinned;

  useEffect(() => {
    setTooltipHovered(false);
    setTooltipPinned(false);
  }, [pathname]);

  useEffect(() => {
    if (!tooltipPinned) return;
    const onDocClick = (e: MouseEvent) => {
      if (tooltipWrapRef.current && !tooltipWrapRef.current.contains(e.target as Node)) {
        setTooltipPinned(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [tooltipPinned]);

  const backControlClass =
    'no-print group/back inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#55627A] dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 hover:bg-[#EFF4FD]/90 dark:hover:bg-white/10 px-2.5 py-1 -mr-2.5 rounded-xl transition-colors cursor-pointer';

  return (
    <header className="woodsy-card relative z-20 overflow-visible px-4 py-3.5 sm:px-6 sm:py-4.5">
      {/* Subtle module-tinted ambient gradient wash clipped to card radius */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-[22px] overflow-hidden bg-gradient-to-l ${accentStyle.wash}`}
      />

      <div className="relative space-y-3.5">
        {/* Dedicated top-right back navigation row */}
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
              className={`hidden sm:flex w-10.5 h-10.5 rounded-2xl items-center justify-center shrink-0 ${accentStyle.tile}`}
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
                    <span aria-hidden="true" className="text-[#CBD5E1] dark:text-slate-600">
                      ·
                    </span>
                    <span className="text-[#64748B] dark:text-slate-400">{meta}</span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2 mt-0.5">
                <h1 className="text-[18px] sm:text-[22px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-slate-100 leading-snug text-balance">
                  {title}
                </h1>

                {subtitle && (
                  <div
                    ref={tooltipWrapRef}
                    className="relative inline-flex items-center shrink-0"
                    onMouseEnter={() => setTooltipHovered(true)}
                    onMouseLeave={() => setTooltipHovered(false)}
                  >
                    <button
                      type="button"
                      aria-label="توضیحات این بخش"
                      aria-describedby={tooltipOpen ? tooltipId : undefined}
                      aria-expanded={tooltipOpen}
                      onClick={() => setTooltipPinned((v) => !v)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setTooltipPinned(false);
                          setTooltipHovered(false);
                        }
                      }}
                      className="w-6.5 h-6.5 rounded-lg text-[#64748B] dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-300 hover:bg-[#EBF2FF] dark:hover:bg-blue-500/20 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                    >
                      <Info className="w-4 h-4" />
                    </button>

                    <AnimatePresence>
                      {tooltipOpen && (
                        <motion.div
                          id={tooltipId}
                          role="tooltip"
                          {...POPOVER_TRANSITION}
                          className="absolute top-full right-0 mt-2 z-50 w-68 max-w-[calc(100vw-3rem)] sm:w-80 rounded-2xl bg-[#0F172A] dark:bg-[#1E293B] text-white/95 border border-white/15 dark:border-slate-600/80 px-3.5 py-2.5 text-[12px] leading-relaxed shadow-[0_16px_38px_-8px_rgba(15,23,42,0.5)]"
                        >
                          {subtitle}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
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
          <div className="pt-3 border-t border-[#E6ECF8]/90 dark:border-slate-800/80">
            {tabs}
          </div>
        )}
      </div>
    </header>
  );
}
