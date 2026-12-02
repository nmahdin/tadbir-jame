import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Layers,
  ListChecks,
  MapPin,
  Menu,
  MessageSquareHeart,
  Plus,
  Settings2,
  ShoppingCart,
  Sliders,
  Star,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { toPersianDigits } from '../../core/logic/platformRules';
import {
  getTierPresentation,
  type ModuleCapabilityTier,
} from '../../core/templates/workspaceTemplates';
import {
  computeProgramKpis,
  getProgramStatusPresentation,
  resolveVisibleProgramSections,
  type IntegratedProgram,
  type ProgramContentItem,
  type ProgramFormField,
  type ProgramLifecycleStatus,
  type ProgramProcurementItem,
  type ProgramRegistrant,
  type ProgramSectionKey,
  type ProgramTaskItem,
  type ProgramTimelineItem,
} from './programHubModel';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanDialog, OceanEmptyState } from '../../shared/ocean-ui/OceanOverlays';
import { OceanFilterBar } from '../../shared/ocean-ui/OceanFilterBar';
import { OceanTable, type OceanColumn } from '../../shared/ocean-ui/OceanTable';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { Checkbox } from '../../components/ui/Checkbox';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';

function formatToman(amount: number): string {
  return `${toPersianDigits(amount.toLocaleString('en-US'))} تومان`;
}

function getCompactTierLabel(tier: ModuleCapabilityTier): string {
  if (tier === 'simple') return 'ساده';
  if (tier === 'advanced') return 'پیشرفته';
  return 'استاندارد';
}

const VALID_SECTIONS: ProgramSectionKey[] = [
  'overview',
  'form',
  'audience',
  'tasks',
  'finance',
  'procurement',
  'content',
  'survey',
  'modules',
];

interface SidebarNavGroup {
  id: string;
  label: string;
  items: {
    key: ProgramSectionKey;
    label: string;
    icon: React.ReactNode;
    badge?: string;
    tierLabel?: string;
  }[];
}

const PHASE_META: Record<
  ProgramTimelineItem['phase'],
  { label: string; tone: 'neutral' | 'info' | 'success' }
> = {
  pre_event: { label: 'پیش از اجرا', tone: 'neutral' },
  live_event: { label: 'روز اجرا', tone: 'info' },
  post_event: { label: 'پس از اجرا', tone: 'success' },
};

const PRIORITY_META: Record<
  ProgramTaskItem['priority'],
  { label: string; tone: 'danger' | 'warning' | 'neutral' }
> = {
  high: { label: 'فوری', tone: 'danger' },
  medium: { label: 'متوسط', tone: 'warning' },
  low: { label: 'عادی', tone: 'neutral' },
};

const TASK_STATUS_META: Record<
  ProgramTaskItem['status'],
  { label: string; tone: 'neutral' | 'info' | 'success' }
> = {
  todo: { label: 'در انتظار', tone: 'neutral' },
  in_progress: { label: 'در حال انجام', tone: 'info' },
  done: { label: 'انجام‌شده', tone: 'success' },
};

const REGISTRANT_STATUS_META: Record<
  ProgramRegistrant['status'],
  { label: string; tone: 'success' | 'warning' | 'info' | 'danger' }
> = {
  confirmed: { label: 'تأییدشده', tone: 'info' },
  pending: { label: 'در انتظار تأیید', tone: 'warning' },
  checked_in: { label: 'حضور ثبت‌شده', tone: 'success' },
  cancelled: { label: 'لغوشده', tone: 'danger' },
};

const PROCUREMENT_STATUS_META: Record<
  ProgramProcurementItem['status'],
  { label: string; tone: 'neutral' | 'info' | 'success' }
> = {
  requested: { label: 'درخواستی', tone: 'neutral' },
  purchased: { label: 'خریداری‌شده', tone: 'info' },
  delivered: { label: 'تحویل‌شده', tone: 'success' },
};

const CONTENT_KIND_LABELS: Record<ProgramContentItem['kind'], string> = {
  landing: 'صفحه معرفی',
  announcement: 'اطلاعیه',
  agenda_note: 'یادداشت کنداکتور',
  checklist: 'چک‌لیست اجرا',
};

const FIELD_TYPE_LABELS: Record<ProgramFormField['type'], string> = {
  text: 'متن کوتاه',
  phone: 'شماره تماس',
  email: 'ایمیل',
  select: 'فهرست انتخابی',
  textarea: 'توضیحات چندخطی',
};

export const ProgramHubWorkspacePage: React.FC = () => {
  const { programId, section } = useParams<{ programId: string; section?: string }>();
  const navigate = useNavigate();
  const {
    integratedPrograms,
    updateIntegratedProgram,
    syncProcurementToProgramFinance,
    pushToast,
  } = useTadbir();

  const program = useMemo(
    () => integratedPrograms.find((p) => p.id === programId) ?? null,
    [integratedPrograms, programId]
  );

  const activeSection: ProgramSectionKey =
    section && VALID_SECTIONS.includes(section as ProgramSectionKey)
      ? (section as ProgramSectionKey)
      : 'overview';

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Overview Timeline State
  const [phaseFilter, setPhaseFilter] = useState<'all' | ProgramTimelineItem['phase']>('all');
  const [tlTitle, setTlTitle] = useState('');
  const [tlPhase, setTlPhase] = useState<ProgramTimelineItem['phase']>('pre_event');
  const [tlDate, setTlDate] = useState('۱۴۰۵/۱۰/۱۵');
  const [tlTime, setTlTime] = useState('۱۰:۰۰ تا ۱۱:۳۰');
  const [tlOwner, setTlOwner] = useState('سارا رضایی');

  // Registration Form Builder & Settings State
  const [formTitleDraft, setFormTitleDraft] = useState('');
  const [formDescDraft, setFormDescDraft] = useState('');
  const [formCapacityDraft, setFormCapacityDraft] = useState('120');
  const [formFeeDraft, setFormFeeDraft] = useState('0');
  const [formOpenDateDraft, setFormOpenDateDraft] = useState('۱۴۰۵/۰۹/۱۵');
  const [formCloseDateDraft, setFormCloseDateDraft] = useState('۱۴۰۵/۱۰/۱۵');
  const [formSlugDraft, setFormSlugDraft] = useState('');
  const [formConfirmDraft, setFormConfirmDraft] = useState('');
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<ProgramFormField['type']>('text');
  const [newFieldRequired, setNewFieldRequired] = useState(true);

  // Audience & Team State
  const [audSearch, setAudSearch] = useState('');
  const [audStatusFilter, setAudStatusFilter] = useState<'all' | ProgramRegistrant['status']>('all');
  const [addRegOpen, setAddRegOpen] = useState(false);
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regOrg, setRegOrg] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teamRole, setTeamRole] = useState('');
  const [teamResp, setTeamResp] = useState('');
  const [teamPhone, setTeamPhone] = useState('');

  // Tasks State
  const [taskSearch, setTaskSearch] = useState('');
  const [taskPhaseFilter, setTaskPhaseFilter] = useState<'all' | ProgramTaskItem['phase']>('all');
  const [taskStatusFilter, setTaskStatusFilter] = useState<'all' | ProgramTaskItem['status']>('all');
  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('سارا رضایی');
  const [newTaskPhase, setNewTaskPhase] = useState<ProgramTaskItem['phase']>('pre_event');
  const [newTaskPriority, setNewTaskPriority] = useState<ProgramTaskItem['priority']>('medium');
  const [newTaskDue, setNewTaskDue] = useState('۱۴۰۵/۱۰/۱۲');

  // Finance State
  const [addFinOpen, setAddFinOpen] = useState(false);
  const [finKind, setFinKind] = useState<'expense' | 'income'>('expense');
  const [finTitle, setFinTitle] = useState('');
  const [finCategory, setFinCategory] = useState('اجرایی و سالن');
  const [finAmount, setFinAmount] = useState('');
  const [finDate, setFinDate] = useState('۱۴۰۵/۱۰/۱۰');
  const [finStatus, setFinStatus] = useState<'paid' | 'pending'>('paid');
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState('');

  // Procurement State
  const [addProcOpen, setAddProcOpen] = useState(false);
  const [procTitle, setProcTitle] = useState('');
  const [procQty, setProcQty] = useState('');
  const [procVendor, setProcVendor] = useState('');
  const [procEst, setProcEst] = useState('');
  const [procActual, setProcActual] = useState('');
  const [procBuyer, setProcBuyer] = useState('امیرحسین کاظمی');

  // Content State
  const [addContentOpen, setAddContentOpen] = useState(false);
  const [cntKind, setCntKind] = useState<ProgramContentItem['kind']>('announcement');
  const [cntTitle, setCntTitle] = useState('');
  const [cntBody, setCntBody] = useState('');
  const [cntPublished, setCntPublished] = useState(true);

  // Survey State
  const [newSurveyQText, setNewSurveyQText] = useState('');
  const [newSurveyQType, setNewSurveyQType] = useState<'rating' | 'text' | 'yes_no'>('rating');

  // Sync form drafts when switching program
  useEffect(() => {
    if (!program) return;
    setFormTitleDraft(program.registrationForm.formTitle);
    setFormDescDraft(program.registrationForm.description);
    setFormCapacityDraft(String(program.registrationForm.capacity));
    setFormFeeDraft(String(program.registrationForm.registrationFeeToman));
    setFormOpenDateDraft(program.registrationForm.openDateJalali);
    setFormCloseDateDraft(program.registrationForm.closeDateJalali);
    setFormSlugDraft(program.registrationForm.publicSlug);
    setFormConfirmDraft(program.registrationForm.confirmationMessage);
    setBudgetDraft(String(program.budgetToman));
    setMobileNavOpen(false);
  }, [program?.id]);

  if (!program) {
    return (
      <PageSurface>
        <OceanEmptyState
          title="میز یکپارچه برنامه یافت نشد"
          description="برنامه مورد نظر وجود ندارد یا حذف شده است. از فهرست برنامه‌ها یکی را انتخاب کنید."
          action={
            <OceanButton variant="primary" onClick={() => navigate('/programs')}>
              بازگشت به فهرست برنامه‌ها
            </OceanButton>
          }
        />
      </PageSurface>
    );
  }

  const kpi = computeProgramKpis(program);
  const statusMeta = getProgramStatusPresentation(program.status);
  const visibleSections = resolveVisibleProgramSections(program);
  const isSectionVisible = visibleSections.includes(activeSection);

  const getModuleMeta = (sec: Exclude<ProgramSectionKey, 'overview' | 'modules'>) =>
    program.modules.find((m) => m.sectionKey === sec);

  const navGroups: SidebarNavGroup[] = [
    {
      id: 'execution',
      label: 'اجرا و زمان‌بندی',
      items: [
        {
          key: 'overview' as const,
          label: 'نمای کلی و کنداکتور',
          icon: <Calendar className="w-4 h-4 shrink-0" />,
          badge: toPersianDigits(program.timeline.length),
        },
        ...(visibleSections.includes('tasks')
          ? [
              {
                key: 'tasks' as const,
                label: 'کارها و وضعیت اجرا',
                icon: <ListChecks className="w-4 h-4 shrink-0" />,
                badge: `${toPersianDigits(kpi.tasksDone)}/${toPersianDigits(kpi.tasksTotal)}`,
                tierLabel: getCompactTierLabel(getModuleMeta('tasks')?.tier ?? 'standard'),
              },
            ]
          : []),
      ],
    },
    {
      id: 'registration',
      label: 'ثبت‌نام و مخاطبان',
      items: [
        ...(visibleSections.includes('form')
          ? [
              {
                key: 'form' as const,
                label: 'فرم ثبت‌نام و تنظیمات',
                icon: <ClipboardList className="w-4 h-4 shrink-0" />,
                badge: program.registrationForm.isOpen ? 'باز' : 'بسته',
                tierLabel: getCompactTierLabel(getModuleMeta('form')?.tier ?? 'standard'),
              },
            ]
          : []),
        ...(visibleSections.includes('audience')
          ? [
              {
                key: 'audience' as const,
                label: 'مخاطبان و اعضای اجرایی',
                icon: <Users className="w-4 h-4 shrink-0" />,
                badge: toPersianDigits(kpi.totalRegistrants),
                tierLabel: getCompactTierLabel(getModuleMeta('audience')?.tier ?? 'simple'),
              },
            ]
          : []),
      ],
    },
    {
      id: 'financial',
      label: 'مالی و تدارکات',
      items: [
        ...(visibleSections.includes('finance')
          ? [
              {
                key: 'finance' as const,
                label: 'مالی، بودجه و پرداخت‌ها',
                icon: <Wallet className="w-4 h-4 shrink-0" />,
                badge: `${toPersianDigits(kpi.budgetUsedPercent)}٪`,
                tierLabel: getCompactTierLabel(getModuleMeta('finance')?.tier ?? 'simple'),
              },
            ]
          : []),
        ...(visibleSections.includes('procurement')
          ? [
              {
                key: 'procurement' as const,
                label: 'خریدها و تدارکات',
                icon: <ShoppingCart className="w-4 h-4 shrink-0" />,
                badge: toPersianDigits(kpi.procurementTotal),
                tierLabel: getCompactTierLabel(getModuleMeta('procurement')?.tier ?? 'simple'),
              },
            ]
          : []),
      ],
    },
    {
      id: 'content_close',
      label: 'محتوا و اختتامیه',
      items: [
        ...(visibleSections.includes('content')
          ? [
              {
                key: 'content' as const,
                label: 'محتوا و اطلاع‌رسانی',
                icon: <FileText className="w-4 h-4 shrink-0" />,
                badge: toPersianDigits(program.contentItems.length),
                tierLabel: getCompactTierLabel(getModuleMeta('content')?.tier ?? 'simple'),
              },
            ]
          : []),
        ...(visibleSections.includes('survey')
          ? [
              {
                key: 'survey' as const,
                label: 'اختتامیه و نظرسنجی',
                icon: <MessageSquareHeart className="w-4 h-4 shrink-0" />,
                badge: kpi.surveyAverageRating ? toPersianDigits(kpi.surveyAverageRating) : undefined,
                tierLabel: getCompactTierLabel(getModuleMeta('survey')?.tier ?? 'standard'),
              },
            ]
          : []),
      ],
    },
    {
      id: 'governance',
      label: 'پیکربندی برنامه',
      items: [
        {
          key: 'modules' as const,
          label: 'ماژول‌ها و امکانات فعال',
          icon: <Settings2 className="w-4 h-4 shrink-0" />,
          badge: `${toPersianDigits(kpi.activeModulesCount)}/${toPersianDigits(program.modules.length)}`,
        },
      ],
    },
  ].filter((g) => g.items.length > 0);

  const navigateSection = (sec: ProgramSectionKey) => {
    setMobileNavOpen(false);
    navigate(sec === 'overview' ? `/programs/${program.id}` : `/programs/${program.id}/${sec}`);
  };

  const activeNavLabel =
    navGroups.flatMap((g) => g.items).find((i) => i.key === activeSection)?.label ??
    'نمای کلی و کنداکتور';

  const mutateProgram = (
    updater: (prev: IntegratedProgram) => IntegratedProgram,
    toastTitle?: string
  ) => {
    updateIntegratedProgram(program.id, updater);
    if (toastTitle) {
      pushToast({ tone: 'success', title: toastTitle });
    }
  };

  // Filtered datasets
  const filteredTimeline = program.timeline.filter(
    (item) => phaseFilter === 'all' || item.phase === phaseFilter
  );

  const filteredAudiences = program.audiences.filter((a) => {
    if (audStatusFilter !== 'all' && a.status !== audStatusFilter) return false;
    const q = audSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      a.fullName.toLowerCase().includes(q) ||
      a.phone.toLowerCase().includes(q) ||
      a.email.toLowerCase().includes(q) ||
      a.organization.toLowerCase().includes(q)
    );
  });

  const filteredTasks = program.tasks.filter((t) => {
    if (taskPhaseFilter !== 'all' && t.phase !== taskPhaseFilter) return false;
    if (taskStatusFilter !== 'all' && t.status !== taskStatusFilter) return false;
    const q = taskSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      t.title.toLowerCase().includes(q) || t.assigneeName.toLowerCase().includes(q)
    );
  });

  // Table Columns
  const audienceColumns: OceanColumn<ProgramRegistrant>[] = [
    {
      key: 'fullName',
      header: 'نام مخاطب و سازمان',
      render: (r) => (
        <div>
          <p className="font-semibold text-[var(--tadbir-text-primary)]">{r.fullName}</p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">{r.organization || 'شخصی'}</p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'اطلاعات تماس',
      render: (r) => (
        <div className="text-[12px]">
          <p className="tabular-nums text-[var(--tadbir-text-primary)]">{r.phone}</p>
          <p dir="ltr" className="font-mono text-[11px] text-[var(--tadbir-text-muted)] text-right">
            {r.email}
          </p>
        </div>
      ),
    },
    {
      key: 'paid',
      header: 'پرداختی ثبت‌نام',
      render: (r) => (
        <span className="tabular-nums font-medium text-[var(--tadbir-text-secondary)]">
          {r.paidToman > 0 ? formatToman(r.paidToman) : 'رایگان / ثبت‌نشده'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'وضعیت',
      render: (r) => (
        <OceanStatusBadge
          tone={REGISTRANT_STATUS_META[r.status].tone}
          label={REGISTRANT_STATUS_META[r.status].label}
        />
      ),
    },
    {
      key: 'actions',
      header: 'عملیات سریع',
      align: 'end',
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          {r.status === 'pending' && (
            <OceanButton
              size="sm"
              variant="secondary"
              onClick={() =>
                mutateProgram(
                  (prev) => ({
                    ...prev,
                    audiences: prev.audiences.map((a) =>
                      a.id === r.id ? { ...a, status: 'confirmed' } : a
                    ),
                  }),
                  `ثبت‌نام «${r.fullName}» تأیید شد`
                )
              }
            >
              تأیید
            </OceanButton>
          )}
          {r.status !== 'checked_in' && r.status !== 'cancelled' && (
            <OceanButton
              size="sm"
              variant="primary"
              icon={<UserCheck className="w-3.5 h-3.5" />}
              onClick={() =>
                mutateProgram(
                  (prev) => ({
                    ...prev,
                    audiences: prev.audiences.map((a) =>
                      a.id === r.id ? { ...a, status: 'checked_in' } : a
                    ),
                  }),
                  `حضور «${r.fullName}» ثبت شد`
                )
              }
            >
              ثبت حضور
            </OceanButton>
          )}
        </div>
      ),
    },
  ];

  const taskColumns: OceanColumn<ProgramTaskItem>[] = [
    {
      key: 'title',
      header: 'عنوان کار و مسئول',
      render: (t) => (
        <div>
          <p
            className={`font-semibold ${
              t.status === 'done'
                ? 'line-through text-[var(--tadbir-text-muted)]'
                : 'text-[var(--tadbir-text-primary)]'
            }`}
          >
            {t.title}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-0.5">
            مسئول: {t.assigneeName}
          </p>
        </div>
      ),
    },
    {
      key: 'phase',
      header: 'مرحله برنامه',
      render: (t) => (
        <OceanStatusBadge tone={PHASE_META[t.phase].tone} label={PHASE_META[t.phase].label} />
      ),
    },
    {
      key: 'priority',
      header: 'اولویت',
      render: (t) => (
        <OceanStatusBadge
          tone={PRIORITY_META[t.priority].tone}
          label={PRIORITY_META[t.priority].label}
        />
      ),
    },
    {
      key: 'due',
      header: 'سررسید',
      render: (t) => <span className="tabular-nums text-[12.5px]">{t.dueDateJalali}</span>,
    },
    {
      key: 'status',
      header: 'وضعیت',
      render: (t) => (
        <OceanStatusBadge
          tone={TASK_STATUS_META[t.status].tone}
          label={TASK_STATUS_META[t.status].label}
        />
      ),
    },
    {
      key: 'action',
      header: 'تغییر وضعیت',
      align: 'end',
      render: (t) => {
        const nextStatus: ProgramTaskItem['status'] =
          t.status === 'todo' ? 'in_progress' : t.status === 'in_progress' ? 'done' : 'todo';
        const nextLabel =
          t.status === 'todo' ? 'شروع کار' : t.status === 'in_progress' ? 'تکمیل شد' : 'بازگشایی';
        return (
          <OceanButton
            size="sm"
            variant={t.status === 'in_progress' ? 'primary' : 'secondary'}
            onClick={() =>
              mutateProgram(
                (prev) => ({
                  ...prev,
                  tasks: prev.tasks.map((item) =>
                    item.id === t.id ? { ...item, status: nextStatus } : item
                  ),
                }),
                `وضعیت کار به «${TASK_STATUS_META[nextStatus].label}» تغییر کرد`
              )
            }
          >
            {nextLabel}
          </OceanButton>
        );
      },
    },
  ];

  const financeColumns: OceanColumn<IntegratedProgram['financeEntries'][number]>[] = [
    {
      key: 'title',
      header: 'شرح تراکنش',
      render: (f) => (
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-[var(--tadbir-text-primary)]">{f.title}</span>
            {f.linkedProcurementId && (
              <span className="px-2 py-0.5 rounded-[6px] bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-[10.5px] font-medium">
                متصل به خریدها
              </span>
            )}
          </div>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">{f.category}</p>
        </div>
      ),
    },
    {
      key: 'kind',
      header: 'نوع',
      render: (f) => (
        <OceanStatusBadge
          tone={f.kind === 'income' ? 'success' : 'warning'}
          label={f.kind === 'income' ? 'درآمد' : 'هزینه'}
        />
      ),
    },
    {
      key: 'amount',
      header: 'مبلغ',
      render: (f) => (
        <span
          className={`tabular-nums font-bold ${
            f.kind === 'income'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-[var(--tadbir-text-primary)]'
          }`}
        >
          {f.kind === 'income' ? '+' : '-'} {formatToman(f.amountToman)}
        </span>
      ),
    },
    {
      key: 'date',
      header: 'تاریخ',
      render: (f) => <span className="tabular-nums text-[12.5px]">{f.dateJalali}</span>,
    },
    {
      key: 'status',
      header: 'وضعیت تسویه',
      render: (f) => (
        <OceanStatusBadge
          tone={f.status === 'paid' ? 'success' : 'neutral'}
          label={f.status === 'paid' ? 'پرداخت‌شده' : 'در انتظار پرداخت'}
        />
      ),
    },
    {
      key: 'toggle',
      header: 'اقدام',
      align: 'end',
      render: (f) => (
        <OceanButton
          size="sm"
          variant="secondary"
          onClick={() =>
            mutateProgram(
              (prev) => ({
                ...prev,
                financeEntries: prev.financeEntries.map((item) =>
                  item.id === f.id
                    ? { ...item, status: item.status === 'paid' ? 'pending' : 'paid' }
                    : item
                ),
              }),
              'وضعیت تسویه سند مالی بروزرسانی شد'
            )
          }
        >
          {f.status === 'paid' ? 'تغییر به معوق' : 'ثبت پرداخت'}
        </OceanButton>
      ),
    },
  ];

  const procurementColumns: OceanColumn<ProgramProcurementItem>[] = [
    {
      key: 'title',
      header: 'قلم خرید و تأمین‌کننده',
      render: (item) => (
        <div>
          <p className="font-semibold text-[var(--tadbir-text-primary)]">{item.title}</p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            تعداد: {item.quantityLabel} · تأمین‌کننده: {item.vendor} · خریدار: {item.buyerName}
          </p>
        </div>
      ),
    },
    {
      key: 'estimated',
      header: 'برآورد هزینه',
      render: (item) => <span className="tabular-nums">{formatToman(item.estimatedToman)}</span>,
    },
    {
      key: 'actual',
      header: 'هزینه واقعی',
      render: (item) => (
        <span className="tabular-nums font-semibold text-[var(--tadbir-text-primary)]">
          {item.actualToman > 0 ? formatToman(item.actualToman) : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'وضعیت تحویل',
      render: (item) => (
        <div className="min-w-[130px]">
          <OceanSelect
            size="sm"
            value={item.status}
            onValueChange={(val) =>
              mutateProgram((prev) => ({
                ...prev,
                procurementItems: prev.procurementItems.map((p) =>
                  p.id === item.id
                    ? { ...p, status: val as ProgramProcurementItem['status'] }
                    : p
                ),
              }))
            }
            options={[
              { value: 'requested', label: PROCUREMENT_STATUS_META.requested.label },
              { value: 'purchased', label: PROCUREMENT_STATUS_META.purchased.label },
              { value: 'delivered', label: PROCUREMENT_STATUS_META.delivered.label },
            ]}
          />
        </div>
      ),
    },
    {
      key: 'financeSync',
      header: 'اتصال به بخش مالی',
      align: 'end',
      render: (item) =>
        item.paidInFinance ? (
          <OceanStatusBadge tone="success" label="ثبت‌شده در مالی" />
        ) : (
          <OceanButton
            size="sm"
            variant="primary"
            icon={<Wallet className="w-3.5 h-3.5" />}
            onClick={() => syncProcurementToProgramFinance(program.id, item.id)}
          >
            ثبت پرداخت در مالی
          </OceanButton>
        ),
    },
  ];

  // Dedicated Sidebar Component Content (shared between Desktop Sticky Sidebar & Mobile White Menu)
  const renderProgramSidebar = () => (
    <div className="flex flex-col h-full bg-white dark:bg-[var(--tadbir-surface)]">
      {/* Program Identity Header */}
      <div className="p-4 border-b border-[var(--tadbir-border-subtle)] space-y-2.5">
        <Link
          to="/programs"
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-primary-text)] transition-colors"
        >
          <ArrowRight className="w-3.5 h-3.5" />
          <span>بازگشت به فهرست برنامه‌ها</span>
        </Link>

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <OceanStatusBadge tone={statusMeta.tone} label={statusMeta.label} />
            <span className="text-[11px] font-semibold text-[var(--tadbir-primary-text)] tabular-nums">
              {toPersianDigits(kpi.activeModulesCount)} ماژول فعال
            </span>
          </div>
          <h1 className="text-[15px] font-bold text-[var(--tadbir-text-primary)] leading-snug pt-0.5">
            {program.title}
          </h1>
          <div className="flex flex-col gap-1 text-[11.5px] text-[var(--tadbir-text-muted)] pt-0.5">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>{program.startDateJalali}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 truncate">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{program.location}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Grouped Program Navigation */}
      <nav aria-label="ناوبری اختصاصی میز یکپارچه برنامه" className="p-3 space-y-4 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.id} className="space-y-1">
            <p className="px-2.5 text-[11px] font-semibold text-[var(--tadbir-text-muted)]">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const isActive = activeSection === item.key;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => navigateSection(item.key)}
                      className={`w-full text-right px-3 py-2.5 rounded-[12px] flex items-center justify-between gap-2 transition-all cursor-pointer ${
                        isActive
                          ? 'bg-gradient-to-l from-[#2563EB] to-[#3B82F6] text-white shadow-xs'
                          : 'text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-text-primary)]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {item.icon}
                        <span className="text-[12.5px] font-semibold truncate">{item.label}</span>
                      </span>
                      <span className="flex items-center gap-1.5 shrink-0">
                        {item.tierLabel && (
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-[6px] font-medium ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-[var(--tadbir-surface-subtle)] text-[var(--tadbir-text-muted)]'
                            }`}
                          >
                            {item.tierLabel}
                          </span>
                        )}
                        {item.badge && (
                          <span
                            className={`text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded-[6px] ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-[var(--tadbir-surface-subtle)] text-[var(--tadbir-text-secondary)]'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );

  // Disabled section fallback
  const renderDisabledNotice = () => {
    const mod = program.modules.find((m) => m.sectionKey === activeSection);
    return (
      <PageSurface className="space-y-4">
        <OceanEmptyState
          title={`ماژول «${mod?.titleFa ?? 'درخواستی'}» برای این برنامه غیرفعال است`}
          description="شما این بخش را از پیکربندی برنامه غیرفعال کرده‌اید. هر زمان نیاز داشتید می‌توانید دوباره آن را با سطح امکانات دلخواه فعال کنید."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {mod && (
                <OceanButton
                  variant="primary"
                  onClick={() =>
                    mutateProgram(
                      (prev) => ({
                        ...prev,
                        modules: prev.modules.map((m) =>
                          m.sectionKey === mod.sectionKey ? { ...m, enabled: true } : m
                        ),
                      }),
                      `ماژول «${mod.titleFa}» دوباره فعال شد`
                    )
                  }
                >
                  فعال‌سازی مجدد این بخش
                </OceanButton>
              )}
              <OceanButton variant="secondary" onClick={() => navigateSection('modules')}>
                تنظیمات ماژول‌های برنامه
              </OceanButton>
            </div>
          }
        />
      </PageSurface>
    );
  };

  return (
    <div className="space-y-4">
      {/* Mobile Program Section Bar (Clean white background) */}
      <div className="lg:hidden rounded-[16px] bg-white dark:bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] shadow-[var(--tadbir-shadow-card)] overflow-hidden">
        <div className="px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-[var(--tadbir-text-muted)] truncate">{program.title}</p>
            <p className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)] truncate">
              {activeNavLabel}
            </p>
          </div>
          <OceanButton
            size="sm"
            variant="secondary"
            icon={mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            onClick={() => setMobileNavOpen((v) => !v)}
          >
            {mobileNavOpen ? 'بستن منو' : 'بخش‌های برنامه'}
          </OceanButton>
        </div>
        {mobileNavOpen && (
          <div className="border-t border-[var(--tadbir-border-subtle)] bg-white dark:bg-[var(--tadbir-surface)]">
            {renderProgramSidebar()}
          </div>
        )}
      </div>

      {/* Desktop 2-Pane Integrated Program Workspace: Dedicated Right Sidebar + Full Dedicated Sub-Page */}
      <div className="flex flex-col lg:flex-row items-start gap-5">
        <aside
          aria-label="سایدبار اختصاصی میز یکپارچه برنامه"
          className="hidden lg:block w-[296px] shrink-0 sticky top-[76px] rounded-[20px] bg-white dark:bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] shadow-[var(--tadbir-shadow-card)] overflow-hidden"
        >
          {renderProgramSidebar()}
        </aside>

        <div className="flex-1 min-w-0 w-full space-y-5">
          {!isSectionVisible ? (
            renderDisabledNotice()
          ) : (
            <>
              {/* 1. OVERVIEW & TIMELINE / CONDUCT */}
              {activeSection === 'overview' && (
                <PageSurface className="space-y-5">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-4 border-b border-[var(--tadbir-border-subtle)]">
                    <div className="space-y-1.5 min-w-0">
                      <p className="text-[12px] font-medium text-[var(--tadbir-primary-text)]">
                        میز یکپارچه برنامه · نمای کلی و کنداکتور
                      </p>
                      <h2 className="text-[20px] font-bold text-[var(--tadbir-text-primary)]">
                        {program.title}
                      </h2>
                      <p className="text-[13px] text-[var(--tadbir-text-secondary)] leading-relaxed">
                        {program.subtitle}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <div className="min-w-[175px]">
                        <OceanSelect
                          size="sm"
                          aria-label="وضعیت چرخه برنامه"
                          value={program.status}
                          onValueChange={(val) =>
                            mutateProgram(
                              (prev) => ({ ...prev, status: val as ProgramLifecycleStatus }),
                              'وضعیت اجرایی برنامه تغییر یافت'
                            )
                          }
                          options={[
                            { value: 'planning', label: 'در حال برنامه‌ریزی' },
                            { value: 'registration_open', label: 'ثبت‌نام فعال' },
                            { value: 'in_progress', label: 'در حال برگزاری' },
                            { value: 'completed', label: 'پایان‌یافته' },
                          ]}
                        />
                      </div>
                      <OceanButton
                        size="sm"
                        variant="secondary"
                        icon={<Settings2 className="w-3.5 h-3.5" />}
                        onClick={() => navigateSection('modules')}
                      >
                        ماژول‌های فعال
                      </OceanButton>
                    </div>
                  </div>

                  {/* 4 Program KPI Cards */}
                  <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
                    <OceanPanel className="p-4 space-y-1.5">
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">مخاطبان و ظرفیت</p>
                      <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
                        {toPersianDigits(kpi.totalRegistrants)} /{' '}
                        {toPersianDigits(program.registrationForm.capacity)}
                      </p>
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                        {toPersianDigits(kpi.checkedInCount)} حضور ثبت‌شده
                      </p>
                    </OceanPanel>

                    <OceanPanel className="p-4 space-y-1.5">
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">پیشرفت کارهای اجرایی</p>
                      <p className="text-[19px] font-bold text-[#2563EB] dark:text-blue-400 tabular-nums">
                        {toPersianDigits(kpi.tasksProgressPercent)}٪
                      </p>
                      <p className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums">
                        {toPersianDigits(kpi.tasksDone)} از {toPersianDigits(kpi.tasksTotal)} کار تکمیل‌شده
                      </p>
                    </OceanPanel>

                    <OceanPanel className="p-4 space-y-1.5">
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">مانده بودجه برنامه</p>
                      <p
                        className={`text-[16px] font-bold tabular-nums ${
                          kpi.remainingBudgetToman < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {formatToman(kpi.remainingBudgetToman)}
                      </p>
                      <p className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums">
                        مصرف: {toPersianDigits(kpi.budgetUsedPercent)}٪ از {formatToman(program.budgetToman)}
                      </p>
                    </OceanPanel>

                    <OceanPanel className="p-4 space-y-1.5">
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">تدارکات و نظرسنجی</p>
                      <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
                        {toPersianDigits(kpi.procurementDelivered)} / {toPersianDigits(kpi.procurementTotal)} قلم
                      </p>
                      <p className="text-[11px] text-amber-600 dark:text-amber-400 tabular-nums">
                        {kpi.surveyAverageRating
                          ? `امتیاز رضایت: ${toPersianDigits(kpi.surveyAverageRating)} از ۵`
                          : 'نظرسنجی هنوز پاسخی ندارد'}
                      </p>
                    </OceanPanel>
                  </div>

                  {/* Interactive Program Timeline & Conduct */}
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-[15px] font-bold text-[var(--tadbir-text-primary)]">
                          کنداکتور و خط زمانی اجرا (قبل، حین و پس از برنامه)
                        </h3>
                        <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                          تمام مراحل کلیدی آماده‌سازی، زمان‌بندی روز اجرا و پیگیری‌های پس از برنامه را یکجا رصد کنید.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 bg-white dark:bg-[var(--tadbir-surface)] p-1 rounded-[12px] border border-[var(--tadbir-border)]">
                        {(
                          [
                            { id: 'all', label: 'همه مراحل' },
                            { id: 'pre_event', label: 'پیش از اجرا' },
                            { id: 'live_event', label: 'روز اجرا' },
                            { id: 'post_event', label: 'پس از اجرا' },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setPhaseFilter(tab.id)}
                            className={`px-3 py-1.5 rounded-[9px] text-[12px] font-semibold transition-all cursor-pointer ${
                              phaseFilter === tab.id
                                ? 'bg-[#2563EB] text-white'
                                : 'text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)]'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      {filteredTimeline.map((step) => (
                        <div
                          key={step.id}
                          className="rounded-[14px] bg-white dark:bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <Checkbox
                              checked={step.done}
                              onChange={() =>
                                mutateProgram((prev) => ({
                                  ...prev,
                                  timeline: prev.timeline.map((item) =>
                                    item.id === step.id ? { ...item, done: !item.done } : item
                                  ),
                                }))
                              }
                            />
                            <div className="min-w-0">
                              <p
                                className={`text-[13.5px] font-semibold ${
                                  step.done
                                    ? 'line-through text-[var(--tadbir-text-muted)]'
                                    : 'text-[var(--tadbir-text-primary)]'
                                }`}
                              >
                                {step.title}
                              </p>
                              <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-0.5 tabular-nums">
                                {step.dateJalali} · ساعت {step.timeRange} · مسئول: {step.ownerName}
                              </p>
                            </div>
                          </div>
                          <OceanStatusBadge
                            tone={PHASE_META[step.phase].tone}
                            label={PHASE_META[step.phase].label}
                          />
                        </div>
                      ))}
                    </div>

                    {/* Quick Add Timeline Step */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!tlTitle.trim()) return;
                        mutateProgram(
                          (prev) => ({
                            ...prev,
                            timeline: [
                              ...prev.timeline,
                              {
                                id: `tl-${Date.now()}`,
                                phase: tlPhase,
                                title: tlTitle.trim(),
                                dateJalali: tlDate,
                                timeRange: tlTime.trim() || '۱۰:۰۰ تا ۱۱:۰۰',
                                ownerName: tlOwner.trim() || 'تیم اجرایی',
                                done: false,
                              },
                            ],
                          }),
                          'گام جدید به کنداکتور برنامه اضافه شد'
                        );
                        setTlTitle('');
                      }}
                      className="rounded-[16px] bg-[var(--tadbir-surface-subtle)]/70 border border-[var(--tadbir-border)] p-4 space-y-3"
                    >
                      <p className="text-[12.5px] font-bold text-[var(--tadbir-text-primary)]">
                        افزودن سریع گام جدید به کنداکتور
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                        <div className="md:col-span-4">
                          <OceanField label="عنوان گام" htmlFor="tl-title">
                            <OceanInput
                              id="tl-title"
                              value={tlTitle}
                              onChange={(e) => setTlTitle(e.target.value)}
                              placeholder="مثلاً: تست نور و صدا با تیم فنی"
                            />
                          </OceanField>
                        </div>
                        <div className="md:col-span-2">
                          <OceanField label="مرحله" htmlFor="tl-phase">
                            <OceanSelect
                              id="tl-phase"
                              value={tlPhase}
                              onValueChange={(v) => setTlPhase(v as ProgramTimelineItem['phase'])}
                              options={[
                                { value: 'pre_event', label: 'پیش از اجرا' },
                                { value: 'live_event', label: 'روز اجرا' },
                                { value: 'post_event', label: 'پس از اجرا' },
                              ]}
                            />
                          </OceanField>
                        </div>
                        <div className="md:col-span-2">
                          <OceanField label="تاریخ شمسی" htmlFor="tl-date">
                            <JalaliDatePicker
                              id="tl-date"
                              value={tlDate}
                              onChange={setTlDate}
                              size="sm"
                            />
                          </OceanField>
                        </div>
                        <div className="md:col-span-2">
                          <OceanField label="بازه ساعت" htmlFor="tl-time">
                            <OceanInput
                              id="tl-time"
                              value={tlTime}
                              onChange={(e) => setTlTime(e.target.value)}
                              placeholder="۰۹:۰۰ تا ۱۰:۳۰"
                            />
                          </OceanField>
                        </div>
                        <div className="md:col-span-2">
                          <OceanButton
                            type="submit"
                            variant="primary"
                            className="w-full"
                            icon={<Plus className="w-4 h-4" />}
                          >
                            افزودن
                          </OceanButton>
                        </div>
                      </div>
                    </form>
                  </div>
                </PageSurface>
              )}

              {/* 2. DEDICATED REGISTRATION FORM & SETTINGS PAGE */}
              {activeSection === 'form' && (
                <div className="space-y-5">
                  <PageSurface className="space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--tadbir-border-subtle)]">
                      <div>
                        <p className="text-[12px] font-medium text-[var(--tadbir-primary-text)]">
                          بخش اختصاصی فرم ثبت‌نام برنامه
                        </p>
                        <h2 className="text-[19px] font-bold text-[var(--tadbir-text-primary)]">
                          طراحی فرم ثبت‌نام و تنظیمات پذیرش
                        </h2>
                        <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">
                          فیلدهای فرم ثبت‌نام این برنامه و تنظیمات ظرفیت، تاریخ باز و بسته شدن و تأیید ثبت‌نام را مستقل مدیریت کنید.
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 bg-[var(--tadbir-surface-subtle)] px-3.5 py-2 rounded-[12px] border border-[var(--tadbir-border-subtle)]">
                        <span className="text-[12.5px] font-semibold text-[var(--tadbir-text-primary)]">
                          وضعیت فرم: {program.registrationForm.isOpen ? 'پذیرش فعال' : 'ثبت‌نام بسته'}
                        </span>
                        <ToggleSwitch
                          checked={program.registrationForm.isOpen}
                          ariaLabel="فعال یا غیرفعال کردن فرم ثبت‌نام"
                          onChange={(checked) =>
                            mutateProgram(
                              (prev) => ({
                                ...prev,
                                registrationForm: { ...prev.registrationForm, isOpen: checked },
                              }),
                              checked ? 'فرم ثبت‌نام برنامه باز شد' : 'فرم ثبت‌نام برنامه بسته شد'
                            )
                          }
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                      {/* Left 7 cols: Form Fields Builder + Live Preview */}
                      <div className="xl:col-span-7 space-y-4">
                        <OceanPanel className="space-y-3.5">
                          <div className="flex items-center justify-between">
                            <h3 className="text-[14.5px] font-bold text-[var(--tadbir-text-primary)]">
                              فیلدهای فرم ثبت‌نام ({toPersianDigits(program.registrationForm.fields.length)} فیلد)
                            </h3>
                            <OceanStatusBadge tone="info" label="قابل ویرایش زنده" />
                          </div>

                          <div className="space-y-2">
                            {program.registrationForm.fields.map((field, idx) => (
                              <div
                                key={field.id}
                                className="rounded-[12px] bg-white dark:bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] px-3.5 py-2.5 flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <p className="text-[13px] font-semibold text-[var(--tadbir-text-primary)]">
                                    {toPersianDigits(idx + 1)}. {field.label}
                                    {field.required && (
                                      <span className="text-rose-500 mr-1">*</span>
                                    )}
                                  </p>
                                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                                    نوع فیلد: {FIELD_TYPE_LABELS[field.type]}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2.5 shrink-0">
                                  <Checkbox
                                    checked={field.required}
                                    label="الزامی"
                                    onChange={() =>
                                      mutateProgram((prev) => ({
                                        ...prev,
                                        registrationForm: {
                                          ...prev.registrationForm,
                                          fields: prev.registrationForm.fields.map((f) =>
                                            f.id === field.id
                                              ? { ...f, required: !f.required }
                                              : f
                                          ),
                                        },
                                      }))
                                    }
                                  />
                                  <button
                                    type="button"
                                    aria-label={`حذف فیلد ${field.label}`}
                                    onClick={() =>
                                      mutateProgram(
                                        (prev) => ({
                                          ...prev,
                                          registrationForm: {
                                            ...prev.registrationForm,
                                            fields: prev.registrationForm.fields.filter(
                                              (f) => f.id !== field.id
                                            ),
                                          },
                                        }),
                                        `فیلد «${field.label}» حذف شد`
                                      )
                                    }
                                    className="w-8 h-8 rounded-[10px] flex items-center justify-center text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Add New Field */}
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!newFieldLabel.trim()) return;
                              mutateProgram(
                                (prev) => ({
                                  ...prev,
                                  registrationForm: {
                                    ...prev.registrationForm,
                                    fields: [
                                      ...prev.registrationForm.fields,
                                      {
                                        id: `ff-${Date.now()}`,
                                        label: newFieldLabel.trim(),
                                        type: newFieldType,
                                        required: newFieldRequired,
                                      },
                                    ],
                                  },
                                }),
                                'فیلد جدید به فرم ثبت‌نام اضافه شد'
                              );
                              setNewFieldLabel('');
                            }}
                            className="pt-3 border-t border-[var(--tadbir-border-subtle)] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                          >
                            <div className="sm:col-span-5">
                              <OceanField label="عنوان فیلد جدید" htmlFor="new-ff-label">
                                <OceanInput
                                  id="new-ff-label"
                                  value={newFieldLabel}
                                  onChange={(e) => setNewFieldLabel(e.target.value)}
                                  placeholder="مثلاً: شماره ملی یا سمت"
                                />
                              </OceanField>
                            </div>
                            <div className="sm:col-span-3">
                              <OceanField label="نوع" htmlFor="new-ff-type">
                                <OceanSelect
                                  id="new-ff-type"
                                  value={newFieldType}
                                  onValueChange={(v) => setNewFieldType(v as ProgramFormField['type'])}
                                  options={[
                                    { value: 'text', label: 'متن کوتاه' },
                                    { value: 'phone', label: 'شماره تماس' },
                                    { value: 'email', label: 'ایمیل' },
                                    { value: 'select', label: 'انتخابی' },
                                    { value: 'textarea', label: 'توضیحات' },
                                  ]}
                                />
                              </OceanField>
                            </div>
                            <div className="sm:col-span-2 pb-2">
                              <Checkbox
                                checked={newFieldRequired}
                                onChange={(checked) => setNewFieldRequired(checked)}
                                label="الزامی"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <OceanButton type="submit" variant="primary" className="w-full">
                                افزودن
                              </OceanButton>
                            </div>
                          </form>
                        </OceanPanel>

                        {/* Live Form Preview */}
                        <OceanPanel className="space-y-3 bg-[var(--tadbir-surface-subtle)]/40">
                          <div className="flex items-center justify-between">
                            <h3 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)]">
                              پیش‌نمایش زنده فرم برای مخاطبان
                            </h3>
                            <span dir="ltr" className="text-[11px] font-mono text-[var(--tadbir-text-muted)]">
                              /p/{program.registrationForm.publicSlug}
                            </span>
                          </div>
                          <div className="rounded-[16px] bg-white dark:bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] p-4 space-y-3">
                            <div>
                              <p className="text-[14px] font-bold text-[var(--tadbir-text-primary)]">
                                {formTitleDraft || program.registrationForm.formTitle}
                              </p>
                              <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">
                                {formDescDraft || program.registrationForm.description}
                              </p>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {program.registrationForm.fields.map((f) => (
                                <div key={f.id} className="space-y-1">
                                  <span className="text-[11.5px] font-medium text-[var(--tadbir-text-secondary)]">
                                    {f.label}
                                    {f.required && <span className="text-rose-500 mr-0.5">*</span>}
                                  </span>
                                  <div className="h-9 rounded-[10px] border border-[var(--tadbir-border)] bg-[var(--tadbir-surface-subtle)]/50 px-3 flex items-center text-[11.5px] text-[var(--tadbir-text-muted)]">
                                    {f.placeholder || `ورود ${f.label}...`}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </OceanPanel>
                      </div>

                      {/* Right 5 cols: Dedicated Form Settings Panel */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          mutateProgram(
                            (prev) => ({
                              ...prev,
                              registrationForm: {
                                ...prev.registrationForm,
                                formTitle: formTitleDraft.trim() || prev.registrationForm.formTitle,
                                description: formDescDraft.trim(),
                                capacity: Math.max(1, Number(formCapacityDraft) || 50),
                                registrationFeeToman: Math.max(0, Number(formFeeDraft) || 0),
                                openDateJalali: formOpenDateDraft,
                                closeDateJalali: formCloseDateDraft,
                                publicSlug: formSlugDraft.trim() || prev.registrationForm.publicSlug,
                                confirmationMessage: formConfirmDraft.trim(),
                              },
                            }),
                            'تنظیمات اختصاصی فرم ثبت‌نام ذخیره شد'
                          );
                        }}
                        className="xl:col-span-5 rounded-[18px] bg-white dark:bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] p-5 space-y-3.5 h-fit"
                      >
                        <div className="flex items-center gap-2 pb-2 border-b border-[var(--tadbir-border-subtle)]">
                          <Sliders className="w-4 h-4 text-[#2563EB]" />
                          <h3 className="text-[14.5px] font-bold text-[var(--tadbir-text-primary)]">
                            تنظیمات اختصاصی فرم ثبت‌نام
                          </h3>
                        </div>

                        <OceanField label="عنوان نمایشی فرم" htmlFor="cfg-form-title">
                          <OceanInput
                            id="cfg-form-title"
                            value={formTitleDraft}
                            onChange={(e) => setFormTitleDraft(e.target.value)}
                          />
                        </OceanField>

                        <OceanField label="توضیحات بالای فرم" htmlFor="cfg-form-desc">
                          <OceanTextarea
                            id="cfg-form-desc"
                            rows={2}
                            value={formDescDraft}
                            onChange={(e) => setFormDescDraft(e.target.value)}
                          />
                        </OceanField>

                        <div className="grid grid-cols-2 gap-3">
                          <OceanField label="ظرفیت کل (نفر)" htmlFor="cfg-form-cap">
                            <OceanInput
                              id="cfg-form-cap"
                              dir="ltr"
                              value={formCapacityDraft}
                              onChange={(e) => setFormCapacityDraft(e.target.value)}
                            />
                          </OceanField>
                          <OceanField label="هزینه ثبت‌نام (تومان)" htmlFor="cfg-form-fee">
                            <OceanInput
                              id="cfg-form-fee"
                              dir="ltr"
                              value={formFeeDraft}
                              onChange={(e) => setFormFeeDraft(e.target.value)}
                            />
                          </OceanField>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <OceanField label="شروع ثبت‌نام" htmlFor="cfg-form-open">
                            <JalaliDatePicker
                              id="cfg-form-open"
                              value={formOpenDateDraft}
                              onChange={setFormOpenDateDraft}
                              size="sm"
                            />
                          </OceanField>
                          <OceanField label="پایان ثبت‌نام" htmlFor="cfg-form-close">
                            <JalaliDatePicker
                              id="cfg-form-close"
                              value={formCloseDateDraft}
                              onChange={setFormCloseDateDraft}
                              size="sm"
                            />
                          </OceanField>
                        </div>

                        <div className="rounded-[12px] bg-[var(--tadbir-surface-subtle)]/70 border border-[var(--tadbir-border-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-2">
                          <div>
                            <p className="text-[12.5px] font-semibold text-[var(--tadbir-text-primary)]">
                              نیازمند تأیید دستی مدیر برنامه
                            </p>
                            <p className="text-[11px] text-[var(--tadbir-text-muted)]">
                              ثبت‌نام‌ها ابتدا در وضعیت در انتظار قرار گیرند
                            </p>
                          </div>
                          <ToggleSwitch
                            checked={program.registrationForm.requiresApproval}
                            ariaLabel="نیازمند تأیید دستی"
                            onChange={(checked) =>
                              mutateProgram((prev) => ({
                                ...prev,
                                registrationForm: {
                                  ...prev.registrationForm,
                                  requiresApproval: checked,
                                },
                              }))
                            }
                          />
                        </div>

                        <OceanField label="نشانی اختصاصی لینک فرم" htmlFor="cfg-form-slug">
                          <OceanInput
                            id="cfg-form-slug"
                            dir="ltr"
                            value={formSlugDraft}
                            onChange={(e) => setFormSlugDraft(e.target.value)}
                          />
                        </OceanField>

                        <OceanField label="پیام تأیید پس از ثبت‌نام" htmlFor="cfg-form-confirm">
                          <OceanTextarea
                            id="cfg-form-confirm"
                            rows={2}
                            value={formConfirmDraft}
                            onChange={(e) => setFormConfirmDraft(e.target.value)}
                          />
                        </OceanField>

                        <OceanButton type="submit" variant="primary" className="w-full">
                          ذخیره تنظیمات فرم
                        </OceanButton>
                      </form>
                    </div>
                  </PageSurface>
                </div>
              )}

              {/* 3. AUDIENCE & TEAM DIRECTORY */}
              {activeSection === 'audience' && (
                <PageSurface className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--tadbir-border-subtle)]">
                    <div>
                      <p className="text-[12px] font-medium text-[var(--tadbir-primary-text)]">
                        مخاطبان ثبت‌نام‌شده و تیم برگزاری
                      </p>
                      <h2 className="text-[19px] font-bold text-[var(--tadbir-text-primary)]">
                        لیست مخاطبان و اعضای اجرایی برنامه
                      </h2>
                    </div>
                    <OceanButton
                      variant="primary"
                      icon={<UserPlus className="w-4 h-4" />}
                      onClick={() => setAddRegOpen(true)}
                    >
                      افزودن مخاطب جدید
                    </OceanButton>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <OceanPanel className="p-3.5">
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">کل مخاطبان</p>
                      <p className="text-[18px] font-bold tabular-nums mt-0.5">
                        {toPersianDigits(kpi.totalRegistrants)} نفر
                      </p>
                    </OceanPanel>
                    <OceanPanel className="p-3.5">
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">تأییدشده / حاضر</p>
                      <p className="text-[18px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                        {toPersianDigits(kpi.confirmedOrCheckedIn)} نفر
                      </p>
                    </OceanPanel>
                    <OceanPanel className="p-3.5">
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">حضور روز برنامه</p>
                      <p className="text-[18px] font-bold text-[#2563EB] dark:text-blue-400 tabular-nums mt-0.5">
                        {toPersianDigits(kpi.checkedInCount)} نفر
                      </p>
                    </OceanPanel>
                    <OceanPanel className="p-3.5">
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">اعضای تیم اجرایی</p>
                      <p className="text-[18px] font-bold tabular-nums mt-0.5">
                        {toPersianDigits(program.teamMembers.length)} نفر
                      </p>
                    </OceanPanel>
                  </div>

                  <OceanFilterBar
                    searchValue={audSearch}
                    onSearchChange={setAudSearch}
                    searchPlaceholder="جستجو بر اساس نام مخاطب، شماره تماس، ایمیل یا شرکت..."
                    activeFilterCount={audStatusFilter !== 'all' ? 1 : 0}
                    onResetFilters={() => {
                      setAudSearch('');
                      setAudStatusFilter('all');
                    }}
                    filterColumns={2}
                  >
                    <OceanField label="وضعیت ثبت‌نام" htmlFor="aud-status-filter">
                      <OceanSelect
                        id="aud-status-filter"
                        value={audStatusFilter}
                        onValueChange={(v) =>
                          setAudStatusFilter(v as 'all' | ProgramRegistrant['status'])
                        }
                        options={[
                          { value: 'all', label: 'همه وضعیت‌ها' },
                          { value: 'confirmed', label: 'تأییدشده' },
                          { value: 'pending', label: 'در انتظار تأیید' },
                          { value: 'checked_in', label: 'حضور ثبت‌شده' },
                          { value: 'cancelled', label: 'لغوشده' },
                        ]}
                      />
                    </OceanField>
                  </OceanFilterBar>

                  <OceanTable
                    data={filteredAudiences}
                    columns={audienceColumns}
                    keyExtractor={(r) => r.id}
                    emptyTitle="مخاطبی با این فیلتر یافت نشد"
                    emptyDescription="عبارت جستجو را تغییر دهید یا مخاطب جدید ثبت کنید."
                  />

                  {/* Executive Team Members Section */}
                  <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] space-y-3.5">
                    <h3 className="text-[15px] font-bold text-[var(--tadbir-text-primary)]">
                      لیست اعضای تیم اجرایی و شرح مسئولیت‌ها
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                      {program.teamMembers.map((member) => (
                        <OceanPanel key={member.id} className="p-4 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[14px] font-bold text-[var(--tadbir-text-primary)]">
                              {member.fullName}
                            </p>
                            <OceanStatusBadge tone="info" label={member.role} />
                          </div>
                          <p className="text-[12px] text-[var(--tadbir-text-secondary)] leading-relaxed">
                            {member.responsibility}
                          </p>
                          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums pt-1">
                            تماس: {member.phone}
                          </p>
                        </OceanPanel>
                      ))}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!teamName.trim()) return;
                        mutateProgram(
                          (prev) => ({
                            ...prev,
                            teamMembers: [
                              ...prev.teamMembers,
                              {
                                id: `tm-${Date.now()}`,
                                fullName: teamName.trim(),
                                role: teamRole.trim() || 'عضو اجرایی',
                                responsibility: teamResp.trim() || 'پشتیبانی اجرایی برنامه',
                                phone: teamPhone.trim() || '—',
                              },
                            ],
                          }),
                          'عضو جدید به تیم اجرایی برنامه اضافه شد'
                        );
                        setTeamName('');
                        setTeamRole('');
                        setTeamResp('');
                        setTeamPhone('');
                      }}
                      className="rounded-[14px] bg-[var(--tadbir-surface-subtle)]/70 border border-[var(--tadbir-border)] p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                    >
                      <div className="sm:col-span-3">
                        <OceanField label="نام عضو تیم" htmlFor="tm-name">
                          <OceanInput
                            id="tm-name"
                            value={teamName}
                            onChange={(e) => setTeamName(e.target.value)}
                            placeholder="مثلاً: کیانوش امینی"
                          />
                        </OceanField>
                      </div>
                      <div className="sm:col-span-2">
                        <OceanField label="نقش" htmlFor="tm-role">
                          <OceanInput
                            id="tm-role"
                            value={teamRole}
                            onChange={(e) => setTeamRole(e.target.value)}
                            placeholder="مسئول پذیرایی"
                          />
                        </OceanField>
                      </div>
                      <div className="sm:col-span-3">
                        <OceanField label="شرح مسئولیت" htmlFor="tm-resp">
                          <OceanInput
                            id="tm-resp"
                            value={teamResp}
                            onChange={(e) => setTeamResp(e.target.value)}
                            placeholder="هماهنگی و اجرا..."
                          />
                        </OceanField>
                      </div>
                      <div className="sm:col-span-2">
                        <OceanField label="شماره تماس" htmlFor="tm-phone">
                          <OceanInput
                            id="tm-phone"
                            value={teamPhone}
                            onChange={(e) => setTeamPhone(e.target.value)}
                            placeholder="۰۹۱۲..."
                          />
                        </OceanField>
                      </div>
                      <div className="sm:col-span-2">
                        <OceanButton type="submit" variant="secondary" className="w-full">
                          افزودن عضو
                        </OceanButton>
                      </div>
                    </form>
                  </div>
                </PageSurface>
              )}

              {/* 4. TASKS & EXECUTION STATUS */}
              {activeSection === 'tasks' && (
                <PageSurface className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--tadbir-border-subtle)]">
                    <div>
                      <p className="text-[12px] font-medium text-[var(--tadbir-primary-text)]">
                        پیگیری کارهای اجرایی برنامه
                      </p>
                      <h2 className="text-[19px] font-bold text-[var(--tadbir-text-primary)]">
                        کارها و وضعیت پیشرفت تیم ({toPersianDigits(kpi.tasksProgressPercent)}٪ تکمیل)
                      </h2>
                    </div>
                    <OceanButton
                      variant="primary"
                      icon={<Plus className="w-4 h-4" />}
                      onClick={() => setAddTaskOpen(true)}
                    >
                      ثبت کار جدید
                    </OceanButton>
                  </div>

                  <OceanFilterBar
                    searchValue={taskSearch}
                    onSearchChange={setTaskSearch}
                    searchPlaceholder="جستجو در عنوان کار یا نام مسئول..."
                    activeFilterCount={
                      (taskPhaseFilter !== 'all' ? 1 : 0) + (taskStatusFilter !== 'all' ? 1 : 0)
                    }
                    onResetFilters={() => {
                      setTaskSearch('');
                      setTaskPhaseFilter('all');
                      setTaskStatusFilter('all');
                    }}
                    filterColumns={2}
                  >
                    <OceanField label="مرحله برنامه" htmlFor="tsk-phase-f">
                      <OceanSelect
                        id="tsk-phase-f"
                        value={taskPhaseFilter}
                        onValueChange={(v) =>
                          setTaskPhaseFilter(v as 'all' | ProgramTaskItem['phase'])
                        }
                        options={[
                          { value: 'all', label: 'همه مراحل' },
                          { value: 'pre_event', label: 'پیش از اجرا' },
                          { value: 'live_event', label: 'روز اجرا' },
                          { value: 'post_event', label: 'پس از اجرا' },
                        ]}
                      />
                    </OceanField>
                    <OceanField label="وضعیت کار" htmlFor="tsk-status-f">
                      <OceanSelect
                        id="tsk-status-f"
                        value={taskStatusFilter}
                        onValueChange={(v) =>
                          setTaskStatusFilter(v as 'all' | ProgramTaskItem['status'])
                        }
                        options={[
                          { value: 'all', label: 'همه وضعیت‌ها' },
                          { value: 'todo', label: 'در انتظار' },
                          { value: 'in_progress', label: 'در حال انجام' },
                          { value: 'done', label: 'انجام‌شده' },
                        ]}
                      />
                    </OceanField>
                  </OceanFilterBar>

                  <OceanTable
                    data={filteredTasks}
                    columns={taskColumns}
                    keyExtractor={(t) => t.id}
                    emptyTitle="کاری مطابق فیلتر فعلی وجود ندارد"
                    emptyDescription="فیلترها را پاک کنید یا کار جدیدی تعریف کنید."
                  />
                </PageSurface>
              )}

              {/* 5. FINANCE, BUDGET & PAYMENTS */}
              {activeSection === 'finance' && (
                <PageSurface className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--tadbir-border-subtle)]">
                    <div>
                      <p className="text-[12px] font-medium text-[var(--tadbir-primary-text)]">
                        بخش مالی مستقل این برنامه
                      </p>
                      <h2 className="text-[19px] font-bold text-[var(--tadbir-text-primary)]">
                        بودجه، هزینه‌ها، درآمدها و وضعیت پرداخت‌ها
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <OceanButton
                        variant="secondary"
                        onClick={() => setBudgetModalOpen(true)}
                      >
                        تنظیم بودجه کل
                      </OceanButton>
                      <OceanButton
                        variant="primary"
                        icon={<Plus className="w-4 h-4" />}
                        onClick={() => setAddFinOpen(true)}
                      >
                        ثبت هزینه یا درآمد
                      </OceanButton>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
                    <OceanPanel className="p-4">
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">بودجه مصوب برنامه</p>
                      <p className="text-[16px] font-bold tabular-nums mt-1">
                        {formatToman(program.budgetToman)}
                      </p>
                    </OceanPanel>
                    <OceanPanel className="p-4">
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">کل هزینه‌های ثبت‌شده</p>
                      <p className="text-[16px] font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-1">
                        {formatToman(kpi.totalExpensesToman)}
                      </p>
                      <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-0.5 tabular-nums">
                        پرداخت‌شده: {formatToman(kpi.paidExpensesToman)}
                      </p>
                    </OceanPanel>
                    <OceanPanel className="p-4">
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">درآمدها و بلیت‌فروشی</p>
                      <p className="text-[16px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
                        {formatToman(kpi.totalIncomeToman)}
                      </p>
                    </OceanPanel>
                    <OceanPanel className="p-4">
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">مانده بودجه فعلی</p>
                      <p
                        className={`text-[16px] font-bold tabular-nums mt-1 ${
                          kpi.remainingBudgetToman < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-[#2563EB] dark:text-blue-400'
                        }`}
                      >
                        {formatToman(kpi.remainingBudgetToman)}
                      </p>
                    </OceanPanel>
                  </div>

                  <OceanTable
                    data={program.financeEntries}
                    columns={financeColumns}
                    keyExtractor={(f) => f.id}
                    emptyTitle="سند مالی ثبت نشده است"
                    emptyDescription="هزینه‌ها و درآمدهای این برنامه را ثبت کنید یا از بخش تدارکات همگام‌سازی نمایید."
                  />
                </PageSurface>
              )}

              {/* 6. PROCUREMENT & SHOPPING LIST */}
              {activeSection === 'procurement' && (
                <PageSurface className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--tadbir-border-subtle)]">
                    <div>
                      <p className="text-[12px] font-medium text-[var(--tadbir-primary-text)]">
                        متصل به بخش مالی برنامه
                      </p>
                      <h2 className="text-[19px] font-bold text-[var(--tadbir-text-primary)]">
                        لیست خریدها، تدارکات و ثبت پرداخت‌ها
                      </h2>
                      <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">
                        با کلیک بر دکمه «ثبت پرداخت در مالی»، هزینه هر قلم خرید به‌صورت خودکار به‌عنوان سند هزینه پرداخت‌شده در بخش مالی این برنامه ثبت می‌شود.
                      </p>
                    </div>
                    <OceanButton
                      variant="primary"
                      icon={<Plus className="w-4 h-4" />}
                      onClick={() => setAddProcOpen(true)}
                    >
                      افزودن قلم خرید
                    </OceanButton>
                  </div>

                  <OceanTable
                    data={program.procurementItems}
                    columns={procurementColumns}
                    keyExtractor={(item) => item.id}
                    emptyTitle="قلم خریدی ثبت نشده است"
                    emptyDescription="لیست خریدها و اقلام تدارکاتی برنامه را اضافه کنید."
                  />
                </PageSurface>
              )}

              {/* 7. PROGRAM CONTENT & ANNOUNCEMENTS */}
              {activeSection === 'content' && (
                <PageSurface className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--tadbir-border-subtle)]">
                    <div>
                      <p className="text-[12px] font-medium text-[var(--tadbir-primary-text)]">
                        بخش محتوای اختصاصی برنامه
                      </p>
                      <h2 className="text-[19px] font-bold text-[var(--tadbir-text-primary)]">
                        محتوا، صفحه معرفی و اطلاعیه‌های برنامه
                      </h2>
                    </div>
                    <OceanButton
                      variant="primary"
                      icon={<Plus className="w-4 h-4" />}
                      onClick={() => setAddContentOpen(true)}
                    >
                      افزودن محتوا یا اطلاعیه
                    </OceanButton>
                  </div>

                  {program.contentItems.length === 0 ? (
                    <OceanEmptyState
                      title="محتوایی برای این برنامه ثبت نشده است"
                      description="متن صفحه معرفی، اطلاعیه‌ها و یادداشت‌های کنداکتور برنامه را اینجا مدیریت کنید."
                    />
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {program.contentItems.map((item) => (
                        <OceanPanel key={item.id} className="p-4.5 space-y-3 flex flex-col justify-between">
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <OceanStatusBadge
                                tone="info"
                                label={CONTENT_KIND_LABELS[item.kind]}
                              />
                              <div className="flex items-center gap-2">
                                <span className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                                  {item.published ? 'منتشرشده' : 'پیش‌نویس'}
                                </span>
                                <ToggleSwitch
                                  checked={item.published}
                                  ariaLabel={`تغییر وضعیت انتشار ${item.title}`}
                                  onChange={(checked) =>
                                    mutateProgram((prev) => ({
                                      ...prev,
                                      contentItems: prev.contentItems.map((c) =>
                                        c.id === item.id ? { ...c, published: checked } : c
                                      ),
                                    }))
                                  }
                                />
                              </div>
                            </div>
                            <h3 className="text-[14.5px] font-bold text-[var(--tadbir-text-primary)]">
                              {item.title}
                            </h3>
                            <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] leading-relaxed">
                              {item.body}
                            </p>
                          </div>
                          <div className="pt-2.5 border-t border-[var(--tadbir-border-subtle)] flex items-center justify-between text-[11.5px] text-[var(--tadbir-text-muted)]">
                            <span className="tabular-nums">آخرین بروزرسانی: {item.updatedAtJalali}</span>
                            <button
                              type="button"
                              onClick={() =>
                                mutateProgram(
                                  (prev) => ({
                                    ...prev,
                                    contentItems: prev.contentItems.filter((c) => c.id !== item.id),
                                  }),
                                  'آیتم محتوایی حذف شد'
                                )
                              }
                              className="text-rose-600 hover:underline font-medium cursor-pointer"
                            >
                              حذف
                            </button>
                          </div>
                        </OceanPanel>
                      ))}
                    </div>
                  )}
                </PageSurface>
              )}

              {/* 8. WRAP-UP & POST-EVENT SURVEY */}
              {activeSection === 'survey' && (
                <PageSurface className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--tadbir-border-subtle)]">
                    <div>
                      <p className="text-[12px] font-medium text-[var(--tadbir-primary-text)]">
                        ارزیابی و اتمام رسمی برنامه
                      </p>
                      <h2 className="text-[19px] font-bold text-[var(--tadbir-text-primary)]">
                        فرم نظرسنجی پس از برنامه و چک‌لیست اختتامیه
                      </h2>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2 bg-[var(--tadbir-surface-subtle)] px-3 py-1.5 rounded-[10px] border border-[var(--tadbir-border-subtle)]">
                        <span className="text-[12px] font-semibold">
                          نظرسنجی {program.survey.isActive ? 'فعال' : 'غیرفعال'}
                        </span>
                        <ToggleSwitch
                          checked={program.survey.isActive}
                          ariaLabel="فعال یا غیرفعال کردن فرم نظرسنجی"
                          onChange={(checked) =>
                            mutateProgram((prev) => ({
                              ...prev,
                              survey: { ...prev.survey, isActive: checked },
                            }))
                          }
                        />
                      </div>
                      <OceanButton
                        variant="primary"
                        icon={<ClipboardCheck className="w-4 h-4" />}
                        onClick={() =>
                          mutateProgram(
                            (prev) => ({ ...prev, status: 'completed' }),
                            'برنامه با موفقیت به وضعیت «پایان‌یافته» تغییر یافت'
                          )
                        }
                      >
                        ثبت اتمام و اختتامیه
                      </OceanButton>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                    {/* Survey Questions Builder */}
                    <div className="xl:col-span-7 space-y-4">
                      <OceanPanel className="space-y-3.5">
                        <h3 className="text-[14.5px] font-bold text-[var(--tadbir-text-primary)]">
                          سوالات فرم نظرسنجی ({toPersianDigits(program.survey.questions.length)} سوال)
                        </h3>
                        <div className="space-y-2">
                          {program.survey.questions.map((q, idx) => (
                            <div
                              key={q.id}
                              className="rounded-[12px] bg-white dark:bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] px-3.5 py-2.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-[13px] font-semibold text-[var(--tadbir-text-primary)]">
                                  {toPersianDigits(idx + 1)}. {q.text}
                                </p>
                                <p className="text-[11px] text-[var(--tadbir-text-muted)]">
                                  نوع پاسخ:{' '}
                                  {q.type === 'rating'
                                    ? 'امتیاز ۱ تا ۵'
                                    : q.type === 'yes_no'
                                      ? 'بله / خیر'
                                      : 'متن تشریحی'}
                                </p>
                              </div>
                              <button
                                type="button"
                                aria-label="حذف سوال"
                                onClick={() =>
                                  mutateProgram((prev) => ({
                                    ...prev,
                                    survey: {
                                      ...prev.survey,
                                      questions: prev.survey.questions.filter(
                                        (item) => item.id !== q.id
                                      ),
                                    },
                                  }))
                                }
                                className="w-8 h-8 rounded-[10px] flex items-center justify-center text-rose-500 hover:bg-rose-50 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!newSurveyQText.trim()) return;
                            mutateProgram(
                              (prev) => ({
                                ...prev,
                                survey: {
                                  ...prev.survey,
                                  questions: [
                                    ...prev.survey.questions,
                                    {
                                      id: `sq-${Date.now()}`,
                                      text: newSurveyQText.trim(),
                                      type: newSurveyQType,
                                      required: true,
                                    },
                                  ],
                                },
                              }),
                              'سوال جدید به فرم نظرسنجی اضافه شد'
                            );
                            setNewSurveyQText('');
                          }}
                          className="pt-3 border-t border-[var(--tadbir-border-subtle)] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                        >
                          <div className="sm:col-span-7">
                            <OceanField label="متن سوال جدید" htmlFor="new-sq-text">
                              <OceanInput
                                id="new-sq-text"
                                value={newSurveyQText}
                                onChange={(e) => setNewSurveyQText(e.target.value)}
                                placeholder="مثلاً: کیفیت پذیرایی و فضای سالن چطور بود؟"
                              />
                            </OceanField>
                          </div>
                          <div className="sm:col-span-3">
                            <OceanField label="نوع" htmlFor="new-sq-type">
                              <OceanSelect
                                id="new-sq-type"
                                value={newSurveyQType}
                                onValueChange={(v) =>
                                  setNewSurveyQType(v as 'rating' | 'text' | 'yes_no')
                                }
                                options={[
                                  { value: 'rating', label: 'امتیاز ستاره‌ای' },
                                  { value: 'yes_no', label: 'بله / خیر' },
                                  { value: 'text', label: 'متن تشریحی' },
                                ]}
                              />
                            </OceanField>
                          </div>
                          <div className="sm:col-span-2">
                            <OceanButton type="submit" variant="primary" className="w-full">
                              افزودن
                            </OceanButton>
                          </div>
                        </form>
                      </OceanPanel>
                    </div>

                    {/* Responses & Wrap-up Checklist */}
                    <div className="xl:col-span-5 space-y-4">
                      <OceanPanel className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-[14.5px] font-bold text-[var(--tadbir-text-primary)]">
                            خلاصه بازخورد شرکت‌کنندگان
                          </h3>
                          <span className="inline-flex items-center gap-1 text-[13px] font-bold text-amber-600 tabular-nums">
                            <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                            {kpi.surveyAverageRating
                              ? `${toPersianDigits(kpi.surveyAverageRating)} از ۵`
                              : 'بدون امتیاز'}
                          </span>
                        </div>
                        {program.survey.responses.length === 0 ? (
                          <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                            هنوز پاسخی ثبت نشده است.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {program.survey.responses.map((resp) => (
                              <div
                                key={resp.id}
                                className="rounded-[12px] bg-[var(--tadbir-surface-subtle)]/70 border border-[var(--tadbir-border-subtle)] p-3 space-y-1"
                              >
                                <div className="flex items-center justify-between text-[12px]">
                                  <span className="font-semibold text-[var(--tadbir-text-primary)]">
                                    {resp.respondentName}
                                  </span>
                                  <span className="text-amber-600 font-bold tabular-nums">
                                    امتیاز {toPersianDigits(resp.rating)} / ۵
                                  </span>
                                </div>
                                <p className="text-[12px] text-[var(--tadbir-text-secondary)]">
                                  {resp.comment}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </OceanPanel>

                      <OceanPanel className="space-y-3">
                        <h3 className="text-[14.5px] font-bold text-[var(--tadbir-text-primary)]">
                          چک‌لیست رسمی اتمام برنامه
                        </h3>
                        <div className="flex flex-col items-start gap-2.5">
                          {program.survey.wrapUpChecklist.map((item) => (
                            <Checkbox
                              key={item.id}
                              checked={item.done}
                              label={item.label}
                              onChange={() =>
                                mutateProgram((prev) => ({
                                  ...prev,
                                  survey: {
                                    ...prev.survey,
                                    wrapUpChecklist: prev.survey.wrapUpChecklist.map((w) =>
                                      w.id === item.id ? { ...w, done: !w.done } : w
                                    ),
                                  },
                                }))
                              }
                            />
                          ))}
                        </div>
                      </OceanPanel>
                    </div>
                  </div>
                </PageSurface>
              )}

              {/* 9. ACTIVE MODULES & CAPABILITIES GOVERNANCE */}
              {activeSection === 'modules' && (
                <PageSurface className="space-y-5">
                  <div className="pb-4 border-b border-[var(--tadbir-border-subtle)] space-y-1">
                    <p className="text-[12px] font-medium text-[var(--tadbir-primary-text)]">
                      کنترل دقیق ماژول‌های متصل به این میز یکپارچه
                    </p>
                    <h2 className="text-[19px] font-bold text-[var(--tadbir-text-primary)]">
                      ماژول‌ها، نوع عملکرد و امکانات فعال برنامه
                    </h2>
                    <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] leading-relaxed">
                      برای هر ماژول می‌توانید وضعیت نمایش در سایدبار اختصاصی برنامه، سطح امکانات (ساده و سبک، استاندارد یا پیشرفته) و دقیقاً قابلیت‌های فعال آن را مشخص کنید.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    {program.modules.map((mod) => {
                      const tierMeta = getTierPresentation(mod.tier);
                      return (
                        <div
                          key={mod.sectionKey}
                          className={`rounded-[18px] border p-4.5 space-y-4 transition-all ${
                            mod.enabled
                              ? 'bg-white dark:bg-[var(--tadbir-surface)] border-[var(--tadbir-border)] shadow-[var(--tadbir-shadow-card)]'
                              : 'bg-[var(--tadbir-surface-subtle)]/50 border-[var(--tadbir-border-subtle)] opacity-80'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-[15px] font-bold text-[var(--tadbir-text-primary)]">
                                  {mod.titleFa}
                                </h3>
                                <OceanStatusBadge
                                  tone={mod.enabled ? tierMeta.tone : 'neutral'}
                                  label={mod.enabled ? `سطح ${tierMeta.label}` : 'غیرفعال در سایدبار'}
                                />
                              </div>
                              <p className="text-[12px] text-[var(--tadbir-text-secondary)] leading-relaxed">
                                {mod.descriptionFa}
                              </p>
                            </div>
                            <ToggleSwitch
                              checked={mod.enabled}
                              ariaLabel={`فعال یا غیرفعال کردن ماژول ${mod.titleFa}`}
                              onChange={(checked) =>
                                mutateProgram(
                                  (prev) => ({
                                    ...prev,
                                    modules: prev.modules.map((m) =>
                                      m.sectionKey === mod.sectionKey
                                        ? { ...m, enabled: checked }
                                        : m
                                    ),
                                  }),
                                  checked
                                    ? `ماژول «${mod.titleFa}» در سایدبار برنامه فعال شد`
                                    : `ماژول «${mod.titleFa}» از سایدبار برنامه مخفی شد`
                                )
                              }
                            />
                          </div>

                          {/* Tier Selector */}
                          <div className="space-y-1.5">
                            <p className="text-[11.5px] font-semibold text-[var(--tadbir-text-muted)]">
                              نوع و سطح امکانات ماژول:
                            </p>
                            <div className="grid grid-cols-3 gap-1.5 bg-[var(--tadbir-surface-subtle)] p-1 rounded-[12px] border border-[var(--tadbir-border-subtle)]">
                              {(['simple', 'standard', 'advanced'] as ModuleCapabilityTier[]).map(
                                (tier) => {
                                  const active = mod.tier === tier;
                                  const tLabel = getTierPresentation(tier).label;
                                  return (
                                    <button
                                      key={tier}
                                      type="button"
                                      disabled={!mod.enabled}
                                      onClick={() =>
                                        mutateProgram(
                                          (prev) => ({
                                            ...prev,
                                            modules: prev.modules.map((m) =>
                                              m.sectionKey === mod.sectionKey
                                                ? { ...m, tier }
                                                : m
                                            ),
                                          }),
                                          `سطح «${mod.titleFa}» به «${tLabel}» تغییر یافت`
                                        )
                                      }
                                      className={`py-1.5 px-2 rounded-[9px] text-[11.5px] font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                                        active
                                          ? 'bg-white dark:bg-[var(--tadbir-surface-elevated)] text-[#2563EB] dark:text-blue-400 shadow-xs'
                                          : 'text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)]'
                                      }`}
                                    >
                                      {tLabel}
                                    </button>
                                  );
                                }
                              )}
                            </div>
                          </div>

                          {/* Granular Capabilities */}
                          <div className="space-y-2 pt-1 border-t border-[var(--tadbir-border-subtle)]">
                            <p className="text-[11.5px] font-semibold text-[var(--tadbir-text-muted)]">
                              امکانات جزئی فعال ({toPersianDigits(mod.enabledCapabilities.length)} از{' '}
                              {toPersianDigits(mod.availableCapabilities.length)}):
                            </p>
                            <div className="flex flex-col items-start gap-2">
                              {mod.availableCapabilities.map((cap) => {
                                const isChecked = mod.enabledCapabilities.includes(cap.key);
                                return (
                                  <Checkbox
                                    key={cap.key}
                                    checked={isChecked}
                                    disabled={!mod.enabled}
                                    label={cap.label}
                                    onChange={() =>
                                      mutateProgram((prev) => ({
                                        ...prev,
                                        modules: prev.modules.map((m) => {
                                          if (m.sectionKey !== mod.sectionKey) return m;
                                          const nextCaps = m.enabledCapabilities.includes(cap.key)
                                            ? m.enabledCapabilities.filter((k) => k !== cap.key)
                                            : [...m.enabledCapabilities, cap.key];
                                          return { ...m, enabledCapabilities: nextCaps };
                                        }),
                                      }))
                                    }
                                  />
                                );
                              })}
                            </div>
                          </div>

                          {mod.enabled && (
                            <div className="pt-2 border-t border-[var(--tadbir-border-subtle)] flex justify-end">
                              <OceanButton
                                size="sm"
                                variant="secondary"
                                icon={<ChevronLeft className="w-3.5 h-3.5" />}
                                onClick={() => navigateSection(mod.sectionKey)}
                              >
                                ورود به صفحه {mod.titleFa}
                              </OceanButton>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </PageSurface>
              )}
            </>
          )}
        </div>
      </div>

      {/* Add Registrant Modal */}
      <OceanDialog
        open={addRegOpen}
        onClose={() => setAddRegOpen(false)}
        title="ثبت مخاطب جدید در برنامه"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setAddRegOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              onClick={() => {
                if (!regName.trim()) return;
                mutateProgram(
                  (prev) => ({
                    ...prev,
                    audiences: [
                      {
                        id: `aud-${Date.now()}`,
                        fullName: regName.trim(),
                        phone: regPhone.trim() || '۰۹۱۲۰۰۰۰۰۰۰',
                        email: regEmail.trim() || 'guest@example.ir',
                        organization: regOrg.trim() || 'شخصی',
                        status: prev.registrationForm.requiresApproval ? 'pending' : 'confirmed',
                        paidToman: prev.registrationForm.registrationFeeToman,
                        registeredAtJalali: '۱۴۰۵/۱۰/۰۶',
                      },
                      ...prev.audiences,
                    ],
                  }),
                  'مخاطب جدید با موفقیت ثبت شد'
                );
                setRegName('');
                setRegPhone('');
                setRegEmail('');
                setRegOrg('');
                setAddRegOpen(false);
              }}
            >
              ثبت مخاطب
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3.5">
          <OceanField label="نام و نام خانوادگی" htmlFor="reg-name" required>
            <OceanInput
              id="reg-name"
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="مثال: آرش محمدی"
            />
          </OceanField>
          <div className="grid grid-cols-2 gap-3">
            <OceanField label="شماره تماس" htmlFor="reg-phone">
              <OceanInput
                id="reg-phone"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="۰۹۱۲..."
              />
            </OceanField>
            <OceanField label="سازمان یا شرکت" htmlFor="reg-org">
              <OceanInput
                id="reg-org"
                value={regOrg}
                onChange={(e) => setRegOrg(e.target.value)}
                placeholder="نام شرکت"
              />
            </OceanField>
          </div>
          <OceanField label="ایمیل" htmlFor="reg-email">
            <OceanInput
              id="reg-email"
              dir="ltr"
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              placeholder="user@company.ir"
            />
          </OceanField>
        </div>
      </OceanDialog>

      {/* Add Task Modal */}
      <OceanDialog
        open={addTaskOpen}
        onClose={() => setAddTaskOpen(false)}
        title="ثبت کار اجرایی جدید"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setAddTaskOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              onClick={() => {
                if (!newTaskTitle.trim()) return;
                mutateProgram(
                  (prev) => ({
                    ...prev,
                    tasks: [
                      {
                        id: `tsk-${Date.now()}`,
                        title: newTaskTitle.trim(),
                        assigneeName: newTaskAssignee.trim() || 'تیم اجرایی',
                        phase: newTaskPhase,
                        dueDateJalali: newTaskDue,
                        priority: newTaskPriority,
                        status: 'todo',
                      },
                      ...prev.tasks,
                    ],
                  }),
                  'کار جدید ثبت شد'
                );
                setNewTaskTitle('');
                setAddTaskOpen(false);
              }}
            >
              ذخیره کار
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3.5">
          <OceanField label="عنوان کار" htmlFor="nt-title" required>
            <OceanInput
              id="nt-title"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="مثلاً: هماهنگی نهایی با عکاس و فیلم‌بردار"
            />
          </OceanField>
          <div className="grid grid-cols-2 gap-3">
            <OceanField label="مسئول انجام" htmlFor="nt-assignee">
              <OceanInput
                id="nt-assignee"
                value={newTaskAssignee}
                onChange={(e) => setNewTaskAssignee(e.target.value)}
              />
            </OceanField>
            <OceanField label="سررسید (شمسی)" htmlFor="nt-due">
              <JalaliDatePicker
                id="nt-due"
                value={newTaskDue}
                onChange={setNewTaskDue}
                size="sm"
              />
            </OceanField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <OceanField label="مرحله برنامه" htmlFor="nt-phase">
              <OceanSelect
                id="nt-phase"
                value={newTaskPhase}
                onValueChange={(v) => setNewTaskPhase(v as ProgramTaskItem['phase'])}
                options={[
                  { value: 'pre_event', label: 'پیش از اجرا' },
                  { value: 'live_event', label: 'روز اجرا' },
                  { value: 'post_event', label: 'پس از اجرا' },
                ]}
              />
            </OceanField>
            <OceanField label="اولویت" htmlFor="nt-priority">
              <OceanSelect
                id="nt-priority"
                value={newTaskPriority}
                onValueChange={(v) => setNewTaskPriority(v as ProgramTaskItem['priority'])}
                options={[
                  { value: 'high', label: 'فوری' },
                  { value: 'medium', label: 'متوسط' },
                  { value: 'low', label: 'عادی' },
                ]}
              />
            </OceanField>
          </div>
        </div>
      </OceanDialog>

      {/* Add Financial Record Modal */}
      <OceanDialog
        open={addFinOpen}
        onClose={() => setAddFinOpen(false)}
        title="ثبت هزینه یا درآمد در برنامه"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setAddFinOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              onClick={() => {
                const amount = Math.max(0, Number(finAmount.replace(/[^0-9]/g, '')) || 0);
                if (!finTitle.trim() || amount <= 0) return;
                mutateProgram(
                  (prev) => ({
                    ...prev,
                    financeEntries: [
                      {
                        id: `fin-${Date.now()}`,
                        kind: finKind,
                        title: finTitle.trim(),
                        category: finCategory.trim() || 'عمومی',
                        amountToman: amount,
                        dateJalali: finDate,
                        status: finStatus,
                      },
                      ...prev.financeEntries,
                    ],
                  }),
                  'تراکنش مالی جدید ثبت شد'
                );
                setFinTitle('');
                setFinAmount('');
                setAddFinOpen(false);
              }}
            >
              ثبت سند مالی
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <OceanField label="نوع تراکنش" htmlFor="fin-kind">
              <OceanSelect
                id="fin-kind"
                value={finKind}
                onValueChange={(v) => setFinKind(v as 'expense' | 'income')}
                options={[
                  { value: 'expense', label: 'هزینه' },
                  { value: 'income', label: 'درآمد / حمایت مالی' },
                ]}
              />
            </OceanField>
            <OceanField label="وضعیت پرداخت" htmlFor="fin-status">
              <OceanSelect
                id="fin-status"
                value={finStatus}
                onValueChange={(v) => setFinStatus(v as 'paid' | 'pending')}
                options={[
                  { value: 'paid', label: 'پرداخت‌شده' },
                  { value: 'pending', label: 'در انتظار پرداخت' },
                ]}
              />
            </OceanField>
          </div>
          <OceanField label="شرح تراکنش" htmlFor="fin-title" required>
            <OceanInput
              id="fin-title"
              value={finTitle}
              onChange={(e) => setFinTitle(e.target.value)}
              placeholder="مثلاً: قرارداد عکاسی و پوشش تصویری"
            />
          </OceanField>
          <div className="grid grid-cols-3 gap-3">
            <OceanField label="مبلغ (تومان)" htmlFor="fin-amount" required>
              <OceanInput
                id="fin-amount"
                dir="ltr"
                value={finAmount}
                onChange={(e) => setFinAmount(e.target.value)}
                placeholder="8500000"
              />
            </OceanField>
            <OceanField label="دسته‌بندی" htmlFor="fin-cat">
              <OceanInput
                id="fin-cat"
                value={finCategory}
                onChange={(e) => setFinCategory(e.target.value)}
              />
            </OceanField>
            <OceanField label="تاریخ شمسی" htmlFor="fin-date">
              <JalaliDatePicker
                id="fin-date"
                value={finDate}
                onChange={setFinDate}
                size="sm"
              />
            </OceanField>
          </div>
        </div>
      </OceanDialog>

      {/* Budget Modal */}
      <OceanDialog
        open={budgetModalOpen}
        onClose={() => setBudgetModalOpen(false)}
        title="تنظیم سقف بودجه کل برنامه"
        maxWidthClass="max-w-md"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setBudgetModalOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              onClick={() => {
                const next = Math.max(0, Number(budgetDraft.replace(/[^0-9]/g, '')) || 0);
                mutateProgram(
                  (prev) => ({ ...prev, budgetToman: next }),
                  'سقف بودجه برنامه بروزرسانی شد'
                );
                setBudgetModalOpen(false);
              }}
            >
              ذخیره بودجه
            </OceanButton>
          </>
        }
      >
        <OceanField label="بودجه مصوب کل (تومان)" htmlFor="budget-cap-input">
          <OceanInput
            id="budget-cap-input"
            dir="ltr"
            value={budgetDraft}
            onChange={(e) => setBudgetDraft(e.target.value)}
          />
        </OceanField>
      </OceanDialog>

      {/* Add Procurement Modal */}
      <OceanDialog
        open={addProcOpen}
        onClose={() => setAddProcOpen(false)}
        title="افزودن قلم به لیست خرید و تدارکات"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setAddProcOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              onClick={() => {
                if (!procTitle.trim()) return;
                mutateProgram(
                  (prev) => ({
                    ...prev,
                    procurementItems: [
                      {
                        id: `prc-${Date.now()}`,
                        title: procTitle.trim(),
                        quantityLabel: procQty.trim() || '۱ عدد',
                        vendor: procVendor.trim() || 'تأمین‌کننده عمومی',
                        estimatedToman: Math.max(0, Number(procEst.replace(/[^0-9]/g, '')) || 0),
                        actualToman: Math.max(0, Number(procActual.replace(/[^0-9]/g, '')) || 0),
                        buyerName: procBuyer.trim() || 'تیم تدارکات',
                        status: 'requested',
                        paidInFinance: false,
                      },
                      ...prev.procurementItems,
                    ],
                  }),
                  'قلم جدید به لیست خریدها اضافه شد'
                );
                setProcTitle('');
                setProcQty('');
                setProcVendor('');
                setProcEst('');
                setProcActual('');
                setAddProcOpen(false);
              }}
            >
              ثبت قلم خرید
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3.5">
          <OceanField label="عنوان کالا یا خدمت" htmlFor="prc-title" required>
            <OceanInput
              id="prc-title"
              value={procTitle}
              onChange={(e) => setProcTitle(e.target.value)}
              placeholder="مثلاً: بسته پذیرایی میان‌وعده"
            />
          </OceanField>
          <div className="grid grid-cols-2 gap-3">
            <OceanField label="تعداد / مقدار" htmlFor="prc-qty">
              <OceanInput
                id="prc-qty"
                value={procQty}
                onChange={(e) => setProcQty(e.target.value)}
                placeholder="۱۲۰ بسته"
              />
            </OceanField>
            <OceanField label="تأمین‌کننده" htmlFor="prc-vendor">
              <OceanInput
                id="prc-vendor"
                value={procVendor}
                onChange={(e) => setProcVendor(e.target.value)}
                placeholder="نام فروشگاه یا شرکت"
              />
            </OceanField>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <OceanField label="برآورد (تومان)" htmlFor="prc-est">
              <OceanInput
                id="prc-est"
                dir="ltr"
                value={procEst}
                onChange={(e) => setProcEst(e.target.value)}
                placeholder="5000000"
              />
            </OceanField>
            <OceanField label="واقعی (تومان)" htmlFor="prc-act">
              <OceanInput
                id="prc-act"
                dir="ltr"
                value={procActual}
                onChange={(e) => setProcActual(e.target.value)}
                placeholder="0"
              />
            </OceanField>
            <OceanField label="مسئول خرید" htmlFor="prc-buyer">
              <OceanInput
                id="prc-buyer"
                value={procBuyer}
                onChange={(e) => setProcBuyer(e.target.value)}
              />
            </OceanField>
          </div>
        </div>
      </OceanDialog>

      {/* Add Content Modal */}
      <OceanDialog
        open={addContentOpen}
        onClose={() => setAddContentOpen(false)}
        title="افزودن محتوا یا اطلاعیه برنامه"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setAddContentOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              onClick={() => {
                if (!cntTitle.trim()) return;
                mutateProgram(
                  (prev) => ({
                    ...prev,
                    contentItems: [
                      {
                        id: `cnt-${Date.now()}`,
                        kind: cntKind,
                        title: cntTitle.trim(),
                        body: cntBody.trim(),
                        published: cntPublished,
                        updatedAtJalali: '۱۴۰۵/۱۰/۰۶',
                      },
                      ...prev.contentItems,
                    ],
                  }),
                  'محتوای جدید در برنامه ثبت شد'
                );
                setCntTitle('');
                setCntBody('');
                setAddContentOpen(false);
              }}
            >
              ذخیره محتوا
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3.5">
          <OceanField label="نوع محتوا" htmlFor="cnt-kind">
            <OceanSelect
              id="cnt-kind"
              value={cntKind}
              onValueChange={(v) => setCntKind(v as ProgramContentItem['kind'])}
              options={[
                { value: 'landing', label: 'صفحه معرفی' },
                { value: 'announcement', label: 'اطلاعیه' },
                { value: 'agenda_note', label: 'یادداشت کنداکتور' },
                { value: 'checklist', label: 'چک‌لیست اجرا' },
              ]}
            />
          </OceanField>
          <OceanField label="عنوان" htmlFor="cnt-title" required>
            <OceanInput
              id="cnt-title"
              value={cntTitle}
              onChange={(e) => setCntTitle(e.target.value)}
              placeholder="عنوان اطلاعیه یا متن معرفی"
            />
          </OceanField>
          <OceanField label="متن محتوا" htmlFor="cnt-body">
            <OceanTextarea
              id="cnt-body"
              rows={4}
              value={cntBody}
              onChange={(e) => setCntBody(e.target.value)}
              placeholder="شرح کامل محتوا..."
            />
          </OceanField>
          <Checkbox
            checked={cntPublished}
            onChange={(checked) => setCntPublished(checked)}
            label="انتشار فوری برای مخاطبان برنامه"
          />
        </div>
      </OceanDialog>
    </div>
  );
};

export default ProgramHubWorkspacePage;
