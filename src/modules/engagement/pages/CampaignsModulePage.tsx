import React, { useMemo, useState } from 'react';
import {
  Activity,
  Archive,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Copy,
  FileCheck2,
  GitBranch,
  History,
  Layers,
  Link2,
  Lock,
  Megaphone,
  MessageSquare,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useTadbir } from '../../../core/context/TadbirContext';
import { formatToman, toPersianDigits } from '../../../core/logic/platformRules';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanDialog, OceanEmptyState } from '../../../shared/ocean-ui/OceanOverlays';
import { OceanDataTable, type OceanColumn } from '../../../shared/ocean-ui/OceanDataTable';
import { useEngagement } from '../EngagementContext';
import {
  computeCampaignBudgetSummary,
  computeCampaignDerivedMetrics,
  computeConsolidatedAttributionReport,
  computeGoalActualValue,
  getActivityBlockingPredecessors,
} from '../campaignRules';
import { EngagementToolbar } from '../components/EngagementToolbar';
import type {
  AudienceSegmentCondition,
  AudienceSelectionMode,
  AudienceType,
  Campaign,
  CampaignActivityStatus,
  CampaignActivityType,
  CampaignAudience,
  CampaignGoalMetricKey,
  CampaignPriority,
  CampaignResourceLink,
  CampaignResourceType,
  CampaignStatus,
  CampaignTeamRole,
  CampaignType,
  CommunicationChannel,
  SegmentFieldKey,
} from '../types';

const CAMPAIGN_TYPE_LABELS: Record<CampaignType, string> = {
  marketing: 'بازاریابی',
  lead_generation: 'جذب سرنخ و مشتری',
  event_promotion: 'ترویج رویداد',
  competition_promotion: 'ترویج مسابقه',
  survey_collection: 'جمع‌آوری نظرسنجی',
  community_engagement: 'مشارکت جامعه کاربری',
  educational: 'آموزشی',
  recruitment: 'استخدام و جذب استعداد',
  internal_communication: 'ارتباطات داخلی سازمانی',
  other: 'سایر',
};

const CAMPAIGN_STATUS_META: Record<
  CampaignStatus,
  { label: string; tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger' }
> = {
  draft: { label: 'پیش‌نویس', tone: 'neutral' },
  planned: { label: 'برنامه‌ریزی‌شده', tone: 'info' },
  active: { label: 'فعال', tone: 'success' },
  paused: { label: 'متوقف موقت', tone: 'warning' },
  completed: { label: 'تکمیل‌شده', tone: 'success' },
  cancelled: { label: 'لغوشده', tone: 'danger' },
  archived: { label: 'بایگانی‌شده', tone: 'neutral' },
};

const PRIORITY_LABELS: Record<CampaignPriority, string> = {
  low: 'کم',
  medium: 'متوسط',
  high: 'بالا',
  critical: 'بحرانی',
};

const GOAL_METRIC_LABELS: Record<CampaignGoalMetricKey, string> = {
  registrations_total: 'کل ثبت‌نام‌ها (خودکار)',
  registrations_approved: 'ثبت‌نام‌های تأییدشده (خودکار)',
  survey_responses: 'پاسخ‌های نظرسنجی (خودکار)',
  event_attendees: 'حضور ثبت‌شده در رویداد (خودکار)',
  competition_entries: 'آثار ارسالی مسابقه (خودکار)',
  challenge_participants: 'شرکت‌کنندگان چالش (خودکار)',
  challenge_completions: 'تکمیل چالش (خودکار)',
  form_submissions: 'پاسخ‌های فرم (خودکار)',
  activities_completed: 'فعالیت‌های تکمیل‌شده کمپین (خودکار)',
  qualified_leads_manual: 'سرنخ‌های واجد شرایط (مشاهده دستی)',
  custom_manual: 'شاخص سفارشی (مشاهده دستی)',
};

const RESOURCE_TYPE_LABELS: Record<CampaignResourceType, string> = {
  event: 'رویداد (Event)',
  registrationProgram: 'برنامه ثبت‌نام',
  form: 'فرم (Form)',
  survey: 'نظرسنجی (Survey)',
  competition: 'مسابقه (Competition)',
  challenge: 'چالش (Challenge)',
  task: 'وظیفه',
  content: 'محتوا',
  digitalAsset: 'دارایی دیجیتال',
};

const RELATIONSHIP_LABELS: Record<CampaignResourceLink['relationshipType'], string> = {
  primary_target: 'هدف اصلی کمپین',
  lead_capture: 'جذب و ثبت‌نام',
  feedback_collection: 'جمع‌آوری بازخورد',
  promotion: 'ترویج و اطلاع‌رسانی',
  supporting: 'منبع پشتیبان',
};

const ACTIVITY_TYPE_LABELS: Record<CampaignActivityType, string> = {
  announcement: 'اطلاعیه',
  open_registration: 'بازگشایی ثبت‌نام',
  promote_event: 'ترویج رویداد',
  launch_survey: 'اجرای نظرسنجی',
  promote_competition: 'ترویج مسابقه',
  announce_challenge: 'اعلام چالش',
  meeting: 'جلسه هماهنگی',
  content_preparation: 'تولید محتوا',
  results_review: 'بازبینی نتایج',
  manual_outreach: 'اطلاع‌رسانی دستی',
};

const ACTIVITY_STATUS_META: Record<
  CampaignActivityStatus,
  { label: string; tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger' }
> = {
  planned: { label: 'برنامه‌ریزی‌شده', tone: 'info' },
  in_progress: { label: 'در حال اجرا', tone: 'warning' },
  completed: { label: 'تکمیل‌شده', tone: 'success' },
  cancelled: { label: 'لغوشده', tone: 'neutral' },
  blocked: { label: 'مسدود', tone: 'danger' },
};

const CHANNEL_LABELS: Record<CommunicationChannel, string> = {
  in_app: 'اعلان درون‌برنامه‌ای',
  email: 'ایمیل (شبیه‌سازی)',
  sms: 'پیامک (شبیه‌سازی)',
  social_media: 'شبکه‌های اجتماعی',
  website: 'وب‌سایت / بنر',
  manual: 'اطلاع‌رسانی دستی / تلفنی',
};

const TEAM_ROLE_LABELS: Record<CampaignTeamRole, string> = {
  owner: 'مالک کمپین',
  manager: 'مدیر اجرایی',
  contributor: 'مشارکت‌کننده',
  analyst: 'تحلیل‌گر داده',
  viewer: 'بازدیدکننده',
};

const SEGMENT_FIELD_LABELS: Record<SegmentFieldKey, string> = {
  registration_status: 'وضعیت ثبت‌نام (مثلاً approved)',
  event_attendance_status: 'وضعیت حضور رویداد (مثلاً checked_in)',
  survey_completed: 'تکمیل نظرسنجی با هویت مشخص (true/false)',
  competition_category: 'شناسه دسته‌بندی مسابقه',
  challenge_status: 'وضعیت چالش (in_progress/completed)',
  participant_tag: 'برچسب یا سازمان شرکت‌کننده',
  created_after: 'تاریخ ثبت‌نام پس از (YYYY-MM-DD)',
  created_before: 'تاریخ ثبت‌نام پیش از (YYYY-MM-DD)',
};

const CampaignProgressBar: React.FC<{
  label: string;
  usedText: string;
  limitText: string;
  percent: number;
  danger?: boolean;
}> = ({ label, usedText, limitText, percent, danger }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[12px]">
        <span className="font-medium text-[var(--ocean-ink-secondary)]">{label}</span>
        <span className="tabular-nums text-[var(--ocean-ink)] font-semibold">
          {usedText} از {limitText} ({toPersianDigits(Math.round(percent))}٪)
        </span>
      </div>
      <div className="h-2 rounded-full bg-[#E8EEF9] dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${
            danger
              ? 'bg-gradient-to-l from-rose-500 to-rose-600'
              : clamped >= 100
                ? 'bg-gradient-to-l from-emerald-500 to-emerald-600'
                : 'bg-gradient-to-l from-[#3B82F6] to-[#2563EB]'
          }`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
};

export const CampaignsModulePage: React.FC = () => {
  const { pushToast, activeWorkspace, workspaceMembers } = useTadbir();
  const {
    repo,
    canManageRole,
    canReviewRole,
    wsCampaigns,
    wsCampaignMemberships,
    wsCampaignGoals,
    wsAudiences,
    wsAudienceMemberships,
    wsCampaignAudiences,
    wsParticipantConsents,
    wsCampaignActivities,
    wsCampaignActivityDependencies,
    wsCampaignResourceLinks,
    wsCampaignCommunications,
    wsCampaignBudgets,
    wsCampaignExpenses,
    wsCampaignMetricObservations,
    wsCampaignAttributions,
    wsCampaignHistory,
    wsCampaignTemplates,
    wsForms,
    wsPrograms,
    wsSurveys,
    wsEvents,
    wsCompetitions,
    wsChallenges,
    createCampaign,
    transitionCampaignStatus,
    createCampaignGoal,
    recordManualGoalObservation,
    createAudience,
    refreshDynamicAudience,
    attachAudienceToCampaign,
    detachAudienceFromCampaign,
    upsertParticipantConsent,
    createCampaignActivity,
    updateCampaignActivityStatus,
    addCampaignActivityDependency,
    removeCampaignActivityDependency,
    linkCampaignResource,
    unlinkCampaignResource,
    createCampaignCommunication,
    updateCommunicationApproval,
    markCommunicationSimulatedSent,
    markCommunicationManualCompleted,
    updateCampaignBudget,
    recordCampaignExpense,
    updateCampaignExpenseStatus,
    addCampaignMember,
    removeCampaignMember,
    createTemplateFromCampaign,
    createCampaignFromTemplate,
    archiveCampaignTemplate,
  } = useEngagement();

  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(wsCampaigns[0]?.id ?? '');
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Create Campaign Dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState(
    `CMP-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`
  );
  const [newType, setNewType] = useState<CampaignType>('event_promotion');
  const [newPriority, setNewPriority] = useState<CampaignPriority>('high');
  const [newObjective, setNewObjective] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newStartAt, setNewStartAt] = useState(new Date().toISOString().slice(0, 10));
  const [newEndAt, setNewEndAt] = useState('2026-12-30');
  const [newBudget, setNewBudget] = useState('15000000');

  // Completion / Cancellation Snapshot Dialog
  const [closeModalStatus, setCloseModalStatus] = useState<'completed' | 'cancelled' | null>(null);
  const [closeNotes, setCloseNotes] = useState('');

  // Instantiate From Template Dialog
  const [tplModalId, setTplModalId] = useState<string | null>(null);
  const [tplNewName, setTplNewName] = useState('');
  const [tplNewCode, setTplNewCode] = useState('');
  const [tplStartAt, setTplStartAt] = useState(new Date().toISOString().slice(0, 10));
  const [tplEndAt, setTplEndAt] = useState('2026-12-30');
  const [tplBudget, setTplBudget] = useState('10000000');

  // Save As Template Dialog
  const [saveTplOpen, setSaveTplOpen] = useState(false);
  const [saveTplName, setSaveTplName] = useState('');

  // Goal & Manual Observation inline forms
  const [goalName, setGoalName] = useState('');
  const [goalMetric, setGoalMetric] = useState<CampaignGoalMetricKey>('registrations_approved');
  const [goalTarget, setGoalTarget] = useState('10');
  const [goalUnit, setGoalUnit] = useState('مورد');
  const [obsGoalId, setObsGoalId] = useState('');
  const [obsValue, setObsValue] = useState('');
  const [obsNote, setObsNote] = useState('');

  // Resource Link form
  const [resType, setResType] = useState<CampaignResourceType>('event');
  const [resId, setResId] = useState('');
  const [resRelation, setResRelation] =
    useState<CampaignResourceLink['relationshipType']>('primary_target');

  // Activity & Dependency forms
  const [actTitle, setActTitle] = useState('');
  const [actDesc, setActDesc] = useState('');
  const [actType, setActType] = useState<CampaignActivityType>('promote_event');
  const [actDate, setActDate] = useState(new Date().toISOString().slice(0, 10));
  const [actException, setActException] = useState(false);
  const [depPredId, setDepPredId] = useState('');
  const [depSuccId, setDepSuccId] = useState('');

  // Audience & Segment form
  const [audName, setAudName] = useState('');
  const [audMode, setAudMode] = useState<AudienceSelectionMode>('dynamic');
  const [audType, setAudType] = useState<AudienceType>('event_registrants');
  const [audLogic, setAudLogic] = useState<'AND' | 'OR'>('AND');
  const [audCondField, setAudCondField] = useState<SegmentFieldKey>('registration_status');
  const [audCondValue, setAudCondValue] = useState('approved');
  const [audRequireConsent, setAudRequireConsent] = useState(true);
  const [attachAudId, setAttachAudId] = useState('');
  const [attachAudType, setAttachAudType] =
    useState<CampaignAudience['associationType']>('primary');

  // Communication form
  const [commTitle, setCommTitle] = useState('');
  const [commDraft, setCommDraft] = useState('');
  const [commChannel, setCommChannel] = useState<CommunicationChannel>('email');
  const [commAudienceId, setCommAudienceId] = useState('');
  const [commDate, setCommDate] = useState(new Date().toISOString().slice(0, 10));

  // Budget & Expense & Team forms
  const [editPlannedBudget, setEditPlannedBudget] = useState('');
  const [editApprovedBudget, setEditApprovedBudget] = useState('');
  const [expCategory, setExpCategory] = useState('تولید محتوا و طراحی');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expIsReversal, setExpIsReversal] = useState(false);
  const [memberUserId, setMemberUserId] = useState('');
  const [memberRole, setMemberRole] = useState<CampaignTeamRole>('contributor');

  const filteredCampaigns = useMemo(
    () =>
      statusFilter === 'all'
        ? wsCampaigns
        : wsCampaigns.filter((c) => c.status === statusFilter),
    [wsCampaigns, statusFilter]
  );

  const selectedCampaign = useMemo(
    () => wsCampaigns.find((c) => c.id === selectedCampaignId) ?? wsCampaigns[0] ?? null,
    [wsCampaigns, selectedCampaignId]
  );

  const selectedMetrics = useMemo(
    () => (selectedCampaign ? computeCampaignDerivedMetrics({ campaign: selectedCampaign, repo }) : null),
    [selectedCampaign, repo]
  );

  const selectedGoals = useMemo(
    () => (selectedCampaign ? wsCampaignGoals.filter((g) => g.campaignId === selectedCampaign.id) : []),
    [wsCampaignGoals, selectedCampaign]
  );

  const selectedLinks = useMemo(
    () => (selectedCampaign ? wsCampaignResourceLinks.filter((l) => l.campaignId === selectedCampaign.id) : []),
    [wsCampaignResourceLinks, selectedCampaign]
  );

  const selectedActivities = useMemo(
    () => (selectedCampaign ? wsCampaignActivities.filter((a) => a.campaignId === selectedCampaign.id) : []),
    [wsCampaignActivities, selectedCampaign]
  );

  const selectedDeps = useMemo(
    () =>
      selectedCampaign
        ? wsCampaignActivityDependencies.filter((d) => d.campaignId === selectedCampaign.id)
        : [],
    [wsCampaignActivityDependencies, selectedCampaign]
  );

  const selectedCampaignAudiences = useMemo(
    () => (selectedCampaign ? wsCampaignAudiences.filter((ca) => ca.campaignId === selectedCampaign.id) : []),
    [wsCampaignAudiences, selectedCampaign]
  );

  const selectedComms = useMemo(
    () => (selectedCampaign ? wsCampaignCommunications.filter((c) => c.campaignId === selectedCampaign.id) : []),
    [wsCampaignCommunications, selectedCampaign]
  );

  const selectedBudget = useMemo(
    () => (selectedCampaign ? wsCampaignBudgets.find((b) => b.campaignId === selectedCampaign.id) : undefined),
    [wsCampaignBudgets, selectedCampaign]
  );

  const selectedExpenses = useMemo(
    () => (selectedCampaign ? wsCampaignExpenses.filter((e) => e.campaignId === selectedCampaign.id) : []),
    [wsCampaignExpenses, selectedCampaign]
  );

  const selectedBudgetSummary = useMemo(
    () =>
      selectedCampaign
        ? computeCampaignBudgetSummary({
            campaignPlannedBudgetToman: selectedCampaign.plannedBudgetToman,
            budget: selectedBudget,
            expenses: selectedExpenses,
          })
        : null,
    [selectedCampaign, selectedBudget, selectedExpenses]
  );

  const selectedTeam = useMemo(
    () =>
      selectedCampaign
        ? wsCampaignMemberships.filter((m) => m.campaignId === selectedCampaign.id && m.status === 'active')
        : [],
    [wsCampaignMemberships, selectedCampaign]
  );

  const selectedHistory = useMemo(
    () => (selectedCampaign ? wsCampaignHistory.filter((h) => h.campaignId === selectedCampaign.id) : []),
    [wsCampaignHistory, selectedCampaign]
  );

  const consolidatedAttribution = useMemo(
    () => computeConsolidatedAttributionReport(wsCampaignAttributions),
    [wsCampaignAttributions]
  );

  const totalPlannedBudgetAll = useMemo(
    () => wsCampaigns.reduce((sum, c) => sum + c.plannedBudgetToman, 0),
    [wsCampaigns]
  );

  const availableResourceOptions = useMemo(() => {
    switch (resType) {
      case 'event':
        return wsEvents.map((x) => ({ value: x.id, label: `${x.title} (${x.status})` }));
      case 'registrationProgram':
        return wsPrograms.map((x) => ({ value: x.id, label: `${x.title} (${x.targetType})` }));
      case 'form':
        return wsForms.map((x) => ({ value: x.id, label: `${x.title} (${x.status})` }));
      case 'survey':
        return wsSurveys.map((x) => ({
          value: x.id,
          label: `${x.title} (${x.anonymous ? 'ناشناس' : 'باهویت'})`,
        }));
      case 'competition':
        return wsCompetitions.map((x) => ({ value: x.id, label: `${x.title} (${x.status})` }));
      case 'challenge':
        return wsChallenges.map((x) => ({ value: x.id, label: `${x.title} (${x.status})` }));
      default:
        return [];
    }
  }, [resType, wsEvents, wsPrograms, wsForms, wsSurveys, wsCompetitions, wsChallenges]);

  const workspaceScopedMembers = useMemo(
    () => workspaceMembers.filter((m) => m.workspaceId === activeWorkspace.id),
    [workspaceMembers, activeWorkspace.id]
  );

  const handleCreateCampaign = () => {
    const res = createCampaign({
      name: newName,
      code: newCode,
      description: newDescription,
      campaignType: newType,
      objective: newObjective,
      priority: newPriority,
      startAt: newStartAt,
      endAt: newEndAt,
      plannedBudgetToman: Number.parseInt(newBudget, 10) || 0,
      tags: [CAMPAIGN_TYPE_LABELS[newType]],
    });
    if (res.ok && res.id) {
      setSelectedCampaignId(res.id);
      setCreateOpen(false);
      setNewName('');
      setNewDescription('');
      setNewObjective('');
      setNewCode(`CMP-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`);
    } else if (!res.ok) {
      pushToast({ tone: 'warning', title: 'خطا در ایجاد کمپین', description: res.message });
    }
  };

  const handleInstantiateTemplate = () => {
    if (!tplModalId) return;
    const res = createCampaignFromTemplate({
      templateId: tplModalId,
      name: tplNewName,
      code: tplNewCode,
      startAt: tplStartAt,
      endAt: tplEndAt,
      plannedBudgetToman: Number.parseInt(tplBudget, 10) || 0,
    });
    if (res.ok && res.id) {
      setSelectedCampaignId(res.id);
      setTplModalId(null);
      setTplNewName('');
      setTplNewCode('');
      setActiveTab('activities');
    } else if (!res.ok) {
      pushToast({ tone: 'warning', title: 'خطا در ساخت از قالب', description: res.message });
    }
  };

  const columns: OceanColumn<Campaign>[] = [
    {
      id: 'name',
      label: 'نام و کد کمپین',
      sortable: true,
      sortValue: (c) => c.name,
      render: (c) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-[var(--ocean-ink)] flex items-center gap-2">
            <span>{c.name}</span>
            {c.finalReportSnapshot && (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300">
                <Lock className="w-3 h-3" />
                اسنپ‌شات نهایی
              </span>
            )}
          </div>
          <div className="text-[11.5px] text-[var(--ocean-ink-muted)] flex items-center gap-2">
            <span dir="ltr" className="font-mono">
              {c.code}
            </span>
            <span>·</span>
            <span>{CAMPAIGN_TYPE_LABELS[c.campaignType]}</span>
          </div>
        </div>
      ),
    },
    {
      id: 'status',
      label: 'وضعیت',
      sortable: true,
      sortValue: (c) => c.status,
      render: (c) => (
        <OceanStatusBadge
          tone={CAMPAIGN_STATUS_META[c.status].tone}
          label={CAMPAIGN_STATUS_META[c.status].label}
        />
      ),
    },
    {
      id: 'schedule',
      label: 'بازه زمانی',
      render: (c) => (
        <span
          dir="ltr"
          className="inline-flex items-center gap-1.5 text-[12px] tabular-nums text-[var(--ocean-ink-secondary)]"
        >
          <span>{c.startAt}</span>
          <span className="text-[var(--ocean-ink-muted)]">→</span>
          <span>{c.endAt}</span>
        </span>
      ),
    },
    {
      id: 'links',
      label: 'منابع متصل',
      render: (c) => {
        const count = wsCampaignResourceLinks.filter((l) => l.campaignId === c.id).length;
        return (
          <span className="text-[12.5px] font-semibold tabular-nums text-[var(--ocean-ink)]">
            {toPersianDigits(count)} ماژول
          </span>
        );
      },
    },
    {
      id: 'budget',
      label: 'بودجه برنامه‌ریزی',
      sortable: true,
      sortValue: (c) => c.plannedBudgetToman,
      render: (c) => (
        <span className="text-[12.5px] tabular-nums text-[var(--ocean-ink-secondary)]">
          {formatToman(c.plannedBudgetToman)}
        </span>
      ),
    },
    {
      id: 'actions',
      label: 'انتخاب',
      align: 'left',
      render: (c) => (
        <OceanButton
          size="sm"
          variant={selectedCampaign?.id === c.id ? 'primary' : 'secondary'}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedCampaignId(c.id);
          }}
        >
          {selectedCampaign?.id === c.id ? 'انتخاب‌شده' : 'مدیریت'}
        </OceanButton>
      ),
    },
  ];

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <PageSurface className="space-y-5">
      <PageHeader
        eyebrow={`فضای کاری فعال: ${activeWorkspace.name}`}
        title="مدیریت کمپین‌ها (Campaigns)"
        subtitle="هماهنگی کمپین‌های بازاریابی، رویداد، مسابقه، نظرسنجی و مشارکت جامعه با پیگیری اهداف، سگمنت‌های رضایت‌محور، وابستگی فعالیت‌ها، بودجه برنامه‌ریزی و گزارش نهایی غیرقابل‌تغییر."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {wsCampaignTemplates.some((t) => !t.archived) && (
              <OceanButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  const first = wsCampaignTemplates.find((t) => !t.archived);
                  if (first) {
                    setTplModalId(first.id);
                    setTplNewName(`${first.name} — دوره جدید`);
                    setTplNewCode(`CMP-TPL-${Math.floor(100 + Math.random() * 899)}`);
                  }
                }}
                disabled={!canManageRole}
              >
                <Copy className="w-4 h-4" />
                <span>ایجاد از قالب</span>
              </OceanButton>
            )}
            <OceanButton
              variant="primary"
              size="sm"
              onClick={() => setCreateOpen(true)}
              disabled={!canManageRole}
            >
              <Plus className="w-4 h-4" />
              <span>کمپین جدید</span>
            </OceanButton>
          </div>
        }
      />

      <EngagementToolbar moduleLabel="مدیریت کمپین‌ها" />

      {/* Top KPI Bento Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <OceanWidget className="p-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[12px] font-medium text-[var(--ocean-ink-muted)]">کمپین‌های فضای کاری</p>
            <p className="text-[22px] font-bold tabular-nums text-[var(--ocean-ink)]">
              {toPersianDigits(wsCampaigns.length)}
            </p>
            <p className="text-[11.5px] text-[var(--ocean-ink-secondary)]">
              {toPersianDigits(wsCampaigns.filter((c) => c.status === 'active').length)} کمپین فعال
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <Megaphone className="w-5 h-5" />
          </span>
        </OceanWidget>

        <OceanWidget className="p-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[12px] font-medium text-[var(--ocean-ink-muted)]">پیوندهای بین‌ماژولی</p>
            <p className="text-[22px] font-bold tabular-nums text-[var(--ocean-ink)]">
              {toPersianDigits(wsCampaignResourceLinks.length)}
            </p>
            <p className="text-[11.5px] text-[var(--ocean-ink-secondary)]">
              اتصال امن به ۶ ماژول تعامل
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-400 flex items-center justify-center shrink-0">
            <Link2 className="w-5 h-5" />
          </span>
        </OceanWidget>

        <OceanWidget className="p-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[12px] font-medium text-[var(--ocean-ink-muted)]">تبدیل‌های یکتای تجمیعی</p>
            <p className="text-[22px] font-bold tabular-nums text-[var(--ocean-ink)]">
              {toPersianDigits(consolidatedAttribution.uniqueOutcomeConversions)}
            </p>
            <p className="text-[11.5px] text-[var(--ocean-ink-secondary)]">
              {toPersianDigits(consolidatedAttribution.uniqueParticipants)} شرکت‌کننده یکتا · بدون دوباره‌شماری
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </span>
        </OceanWidget>

        <OceanWidget className="p-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[12px] font-medium text-[var(--ocean-ink-muted)]">مجموع بودجه برنامه‌ریزی</p>
            <p className="text-[18px] font-bold tabular-nums text-[var(--ocean-ink)]">
              {formatToman(totalPlannedBudgetAll)}
            </p>
            <p className="text-[11.5px] text-[var(--ocean-ink-secondary)]">
              مجزا از دفتر کل مالی (تومان صحیح)
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </span>
        </OceanWidget>
      </div>

      {/* Campaigns Table */}
      <OceanDataTable<Campaign>
        tableId="campaigns-table"
        rows={filteredCampaigns}
        columns={columns}
        searchPlaceholder="جستجوی نام، کد یا هدف کمپین..."
        searchPredicate={(c, q) =>
          `${c.name} ${c.code} ${c.objective} ${c.tags.join(' ')}`.toLowerCase().includes(q.toLowerCase())
        }
        onRowClick={(c) => setSelectedCampaignId(c.id)}
        filters={
          <OceanSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-44"
            aria-label="فیلتر وضعیت کمپین"
            options={[
              { value: 'all', label: `همه وضعیت‌ها (${toPersianDigits(wsCampaigns.length)})` },
              ...(Object.keys(CAMPAIGN_STATUS_META) as CampaignStatus[]).map((st) => ({
                value: st,
                label: CAMPAIGN_STATUS_META[st].label,
              })),
            ]}
          />
        }
        emptyTitle="هنوز کمپینی در این فضای کاری ثبت نشده است"
        emptyDescription="برای شروع، یک کمپین جدید بسازید یا از قالب‌های استاندارد کمپین استفاده کنید."
      />

      {/* Selected Campaign Detail Workbench */}
      {selectedCampaign && selectedMetrics && selectedBudgetSummary && (
        <OceanPanel className="space-y-5">
          {/* Selected Campaign Header & Lifecycle Transitions */}
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-[var(--ocean-border-subtle)]">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <OceanStatusBadge
                  tone={CAMPAIGN_STATUS_META[selectedCampaign.status].tone}
                  label={CAMPAIGN_STATUS_META[selectedCampaign.status].label}
                />
                <span className="rounded-lg bg-[var(--ocean-primary-soft)] px-2 py-0.5 text-[11.5px] font-semibold text-[var(--ocean-primary)]">
                  {CAMPAIGN_TYPE_LABELS[selectedCampaign.campaignType]}
                </span>
                <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                  اولویت: {PRIORITY_LABELS[selectedCampaign.priority]}
                </span>
                <span dir="ltr" className="text-[11.5px] font-mono text-[var(--ocean-ink-muted)]">
                  {selectedCampaign.code}
                </span>
              </div>
              <h2 className="text-[17px] font-bold text-[var(--ocean-ink)]">{selectedCampaign.name}</h2>
              <p className="text-[13px] text-[var(--ocean-ink-secondary)] leading-relaxed max-w-3xl">
                {selectedCampaign.description || selectedCampaign.objective}
              </p>
              <div className="flex flex-wrap items-center gap-4 text-[12px] text-[var(--ocean-ink-muted)] pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span dir="ltr" className="inline-flex items-center gap-1 tabular-nums">
                    <span>{selectedCampaign.startAt}</span>
                    <span>→</span>
                    <span>{selectedCampaign.endAt}</span>
                  </span>
                </span>
                <span>مالک: {selectedCampaign.ownerName}</span>
                <span>پیشرفت فعالیت‌ها: {toPersianDigits(selectedMetrics.activityCompletionPercent)}٪</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {selectedCampaign.status === 'draft' && (
                <OceanButton
                  size="sm"
                  variant="secondary"
                  disabled={!canManageRole}
                  onClick={() => transitionCampaignStatus(selectedCampaign.id, 'planned')}
                >
                  برنامه‌ریزی (Planned)
                </OceanButton>
              )}
              {(selectedCampaign.status === 'draft' ||
                selectedCampaign.status === 'planned' ||
                selectedCampaign.status === 'paused') && (
                <OceanButton
                  size="sm"
                  variant="primary"
                  disabled={!canManageRole}
                  onClick={() => transitionCampaignStatus(selectedCampaign.id, 'active')}
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>فعال‌سازی</span>
                </OceanButton>
              )}
              {selectedCampaign.status === 'active' && (
                <OceanButton
                  size="sm"
                  variant="secondary"
                  disabled={!canManageRole}
                  onClick={() => transitionCampaignStatus(selectedCampaign.id, 'paused')}
                >
                  <PauseCircle className="w-4 h-4" />
                  <span>توقف موقت</span>
                </OceanButton>
              )}
              {(selectedCampaign.status === 'active' || selectedCampaign.status === 'paused') && (
                <OceanButton
                  size="sm"
                  variant="primary"
                  disabled={!canManageRole}
                  onClick={() => {
                    setCloseNotes('');
                    setCloseModalStatus('completed');
                  }}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تکمیل و ثبت اسنپ‌شات</span>
                </OceanButton>
              )}
              {selectedCampaign.status !== 'completed' &&
                selectedCampaign.status !== 'cancelled' &&
                selectedCampaign.status !== 'archived' && (
                  <OceanButton
                    size="sm"
                    variant="danger"
                    disabled={!canManageRole}
                    onClick={() => {
                      setCloseNotes('');
                      setCloseModalStatus('cancelled');
                    }}
                  >
                    <XCircle className="w-4 h-4" />
                    <span>لغو کمپین</span>
                  </OceanButton>
                )}
              {(selectedCampaign.status === 'completed' || selectedCampaign.status === 'cancelled') && (
                <OceanButton
                  size="sm"
                  variant="secondary"
                  disabled={!canManageRole}
                  onClick={() => transitionCampaignStatus(selectedCampaign.id, 'archived')}
                >
                  <Archive className="w-4 h-4" />
                  <span>بایگانی</span>
                </OceanButton>
              )}
            </div>
          </div>

          {/* 7 Section Tabs */}
          <OceanSegmentedTabs
            activeId={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'overview', label: 'نمای کلی و اهداف', count: selectedGoals.length },
              { id: 'resources', label: 'منابع متصل', count: selectedLinks.length },
              { id: 'activities', label: 'فعالیت‌ها', count: selectedActivities.length },
              { id: 'audiences', label: 'مخاطبان و رضایت', count: selectedCampaignAudiences.length },
              { id: 'communications', label: 'ارتباطات', count: selectedComms.length },
              { id: 'budget_team', label: 'بودجه و تیم', count: selectedExpenses.length },
              {
                id: 'templates_history',
                label: 'قالب‌ها و تاریخچه',
                count: wsCampaignTemplates.filter((t) => !t.archived).length,
              },
            ]}
          />

          {/* ==================== TAB 1: OVERVIEW, GOALS & DERIVED METRICS ==================== */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              {/* Frozen Final Snapshot vs Live Recalculated Comparison */}
              {selectedCampaign.finalReportSnapshot && (
                <div className="rounded-[18px] border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/25 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-[13.5px]">
                      <Lock className="w-4 h-4" />
                      <span>
                        گزارش نهایی غیرقابل‌تغییر (اسنپ‌شات ثبت‌شده در{' '}
                        {selectedCampaign.finalReportSnapshot.capturedAt})
                      </span>
                    </div>
                    <OceanStatusBadge
                      tone={selectedCampaign.finalReportSnapshot.unachievedGoalCount === 0 ? 'success' : 'warning'}
                      label={
                        selectedCampaign.finalReportSnapshot.unachievedGoalCount === 0
                          ? 'تمام اهداف محقق شد'
                          : `${toPersianDigits(selectedCampaign.finalReportSnapshot.unachievedGoalCount)} هدف محقق‌نشده`
                      }
                    />
                  </div>
                  <p className="text-[12.5px] text-[var(--ocean-ink-secondary)]">
                    یادداشت اختتام: {selectedCampaign.finalReportSnapshot.completionNotes}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[12.5px]">
                    <div className="rounded-xl bg-white/85 dark:bg-slate-900/70 border border-emerald-200/70 dark:border-emerald-800/60 p-3 space-y-1.5">
                      <p className="font-bold text-[var(--ocean-ink)]">آمار منجمد لحظه تکمیل (Snapshot)</p>
                      <div className="flex justify-between">
                        <span className="text-[var(--ocean-ink-muted)]">ثبت‌نام تأییدشده:</span>
                        <span className="font-bold tabular-nums">
                          {toPersianDigits(
                            selectedCampaign.finalReportSnapshot.derivedMetrics.approvedRegistrationCount
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--ocean-ink-muted)]">پاسخ نظرسنجی:</span>
                        <span className="font-bold tabular-nums">
                          {toPersianDigits(
                            selectedCampaign.finalReportSnapshot.derivedMetrics.surveyResponseCount
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--ocean-ink-muted)]">هزینه ثبت‌شده نهایی:</span>
                        <span className="font-bold tabular-nums">
                          {formatToman(selectedCampaign.finalReportSnapshot.budgetSummary.recordedExpensesToman)}
                        </span>
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/85 dark:bg-slate-900/70 border border-[var(--ocean-border)] p-3 space-y-1.5">
                      <p className="font-bold text-[var(--ocean-ink)]">آمار زنده بازمحاسبه‌شده فعلی (Live)</p>
                      <div className="flex justify-between">
                        <span className="text-[var(--ocean-ink-muted)]">ثبت‌نام تأییدشده:</span>
                        <span className="font-bold tabular-nums">
                          {toPersianDigits(selectedMetrics.approvedRegistrationCount)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--ocean-ink-muted)]">پاسخ نظرسنجی:</span>
                        <span className="font-bold tabular-nums">
                          {toPersianDigits(selectedMetrics.surveyResponseCount)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--ocean-ink-muted)]">هزینه ثبت‌شده فعلی:</span>
                        <span className="font-bold tabular-nums">
                          {formatToman(selectedBudgetSummary.recordedExpensesToman)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Live Derived Metrics Grid (Deduplicated, Honest, Zero Fabricated Data) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-3.5 space-y-1">
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">اندازه مخاطبان (Audience)</p>
                  <p className="text-[19px] font-bold tabular-nums text-[var(--ocean-ink)]">
                    {toPersianDigits(selectedMetrics.audienceSize)}
                  </p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">متمایز از دسترسی واقعی</p>
                </div>
                <div className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-3.5 space-y-1">
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">ثبت‌نام یکتا (تأیید / کل)</p>
                  <p className="text-[19px] font-bold tabular-nums text-[var(--ocean-ink)]">
                    {toPersianDigits(selectedMetrics.approvedRegistrationCount)} /{' '}
                    {toPersianDigits(selectedMetrics.registrationCount)}
                  </p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                    انتظار: {toPersianDigits(selectedMetrics.waitlistedRegistrationCount)}
                  </p>
                </div>
                <div className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-3.5 space-y-1">
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">حضور رویداد / پاسخ فرم</p>
                  <p className="text-[19px] font-bold tabular-nums text-[var(--ocean-ink)]">
                    {toPersianDigits(selectedMetrics.eventAttendanceCount)} /{' '}
                    {toPersianDigits(selectedMetrics.formSubmissionCount)}
                  </p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">استخراج زنده از رکوردها</p>
                </div>
                <div className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-3.5 space-y-1">
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">نظرسنجی و میانگین رضایت</p>
                  <p className="text-[19px] font-bold tabular-nums text-[var(--ocean-ink)]">
                    {toPersianDigits(selectedMetrics.surveyResponseCount)}
                  </p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                    میانگین:{' '}
                    {selectedMetrics.surveyAverageSatisfaction !== null
                      ? toPersianDigits(selectedMetrics.surveyAverageSatisfaction)
                      : 'ثبت نشده'}
                  </p>
                </div>
                <div className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-3.5 space-y-1">
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">مسابقه و چالش</p>
                  <p className="text-[19px] font-bold tabular-nums text-[var(--ocean-ink)]">
                    {toPersianDigits(selectedMetrics.competitionEntryCount)} /{' '}
                    {toPersianDigits(selectedMetrics.challengeParticipantCount)}
                  </p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                    تکمیل چالش: {toPersianDigits(selectedMetrics.challengeCompletionCount)}
                  </p>
                </div>
                <div className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-3.5 space-y-1">
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">شرکت‌کننده یکتا / کل اقدام</p>
                  <p className="text-[19px] font-bold tabular-nums text-[var(--ocean-primary)]">
                    {toPersianDigits(selectedMetrics.uniqueAttributedParticipants)} /{' '}
                    {toPersianDigits(selectedMetrics.totalAttributedActions)}
                  </p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">تفکیک فرد یکتا از اقدامات</p>
                </div>
              </div>

              {/* Goals Progress & Creation */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 space-y-3">
                  <h3 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                    <Target className="w-4 h-4 text-[var(--ocean-primary)]" />
                    <span>اهداف و شاخص‌های کلیدی کمپین</span>
                  </h3>
                  {selectedGoals.length === 0 ? (
                    <OceanEmptyState
                      title="هدفی برای این کمپین تعریف نشده است"
                      description="اهداف خودکار (متصل به رکوردهای واقعی) یا اهداف دستی را از فرم کنار اضافه کنید."
                    />
                  ) : (
                    <div className="space-y-3">
                      {selectedGoals.map((goal) => {
                        const calc = computeGoalActualValue({
                          goal,
                          derivedMetrics: selectedMetrics,
                          observations: wsCampaignMetricObservations,
                        });
                        return (
                          <div
                            key={goal.id}
                            className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-4 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-[13.5px] font-bold text-[var(--ocean-ink)]">{goal.name}</p>
                                <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                                  {GOAL_METRIC_LABELS[goal.metricKey]} ·{' '}
                                  {goal.measurementSource === 'auto_linked'
                                    ? 'محاسبه خودکار از رکوردهای متصل'
                                    : 'نیازمند ثبت مشاهده دستی'}
                                </p>
                              </div>
                              <OceanStatusBadge
                                tone={calc.met ? 'success' : 'info'}
                                label={
                                  calc.met
                                    ? `محقق‌شده (${toPersianDigits(calc.completionPercent)}٪)`
                                    : `${toPersianDigits(calc.actualValue)} از ${toPersianDigits(goal.targetValue)} ${goal.unit}`
                                }
                              />
                            </div>
                            <CampaignProgressBar
                              label="میزان تحقق هدف"
                              usedText={`${toPersianDigits(calc.actualValue)} ${goal.unit}`}
                              limitText={`${toPersianDigits(goal.targetValue)} ${goal.unit}`}
                              percent={calc.completionPercent}
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Add Goal + Manual Observation Card */}
                <div className="space-y-4">
                  <div className="rounded-[18px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-4 space-y-3">
                    <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">افزودن هدف جدید</h4>
                    <OceanField label="عنوان هدف">
                      <OceanInput
                        value={goalName}
                        onChange={(e) => setGoalName(e.target.value)}
                        placeholder="مثلاً ثبت‌نام تأییدشده کارگاه"
                      />
                    </OceanField>
                    <OceanField label="شاخص اندازه‌گیری">
                      <OceanSelect
                        value={goalMetric}
                        onChange={(e) => setGoalMetric(e.target.value as CampaignGoalMetricKey)}
                        options={(Object.keys(GOAL_METRIC_LABELS) as CampaignGoalMetricKey[]).map((k) => ({
                          value: k,
                          label: GOAL_METRIC_LABELS[k],
                        }))}
                      />
                    </OceanField>
                    <div className="grid grid-cols-2 gap-2.5">
                      <OceanField label="مقدار هدف">
                        <OceanInput
                          type="number"
                          min={1}
                          value={goalTarget}
                          onChange={(e) => setGoalTarget(e.target.value)}
                        />
                      </OceanField>
                      <OceanField label="واحد">
                        <OceanInput value={goalUnit} onChange={(e) => setGoalUnit(e.target.value)} />
                      </OceanField>
                    </div>
                    <OceanButton
                      variant="primary"
                      size="sm"
                      className="w-full"
                      disabled={!canManageRole}
                      onClick={() => {
                        const isManual =
                          goalMetric === 'qualified_leads_manual' || goalMetric === 'custom_manual';
                        const res = createCampaignGoal({
                          campaignId: selectedCampaign.id,
                          name: goalName,
                          metricKey: goalMetric,
                          targetValue: Number(goalTarget),
                          unit: goalUnit,
                          measurementSource: isManual ? 'manual' : 'auto_linked',
                        });
                        if (res.ok) setGoalName('');
                        else pushToast({ tone: 'warning', title: res.message });
                      }}
                    >
                      <Plus className="w-4 h-4" />
                      <span>ثبت هدف</span>
                    </OceanButton>
                  </div>

                  {/* Manual Metric Observation */}
                  {selectedGoals.some((g) => g.measurementSource === 'manual') && (
                    <div className="rounded-[18px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-4 space-y-3">
                      <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
                        ثبت مشاهده دستی شاخص
                      </h4>
                      <OceanField label="هدف دستی">
                        <OceanSelect
                          value={obsGoalId}
                          onChange={(e) => setObsGoalId(e.target.value)}
                          options={[
                            { value: '', label: 'انتخاب هدف دستی...' },
                            ...selectedGoals
                              .filter((g) => g.measurementSource === 'manual')
                              .map((g) => ({ value: g.id, label: g.name })),
                          ]}
                        />
                      </OceanField>
                      <OceanField label="مقدار مشاهده‌شده واقعی">
                        <OceanInput
                          type="number"
                          min={0}
                          value={obsValue}
                          onChange={(e) => setObsValue(e.target.value)}
                          placeholder="مثلاً 8"
                        />
                      </OceanField>
                      <OceanField label="توضیح منبع مشاهده">
                        <OceanInput
                          value={obsNote}
                          onChange={(e) => setObsNote(e.target.value)}
                          placeholder="مثلاً گزارش پیگیری تیم فروش"
                        />
                      </OceanField>
                      <OceanButton
                        variant="secondary"
                        size="sm"
                        className="w-full"
                        disabled={!canManageRole || !obsGoalId}
                        onClick={() => {
                          const res = recordManualGoalObservation({
                            campaignId: selectedCampaign.id,
                            goalId: obsGoalId,
                            observedValue: Number(obsValue),
                            note: obsNote,
                          });
                          if (res.ok) {
                            setObsValue('');
                            setObsNote('');
                          } else {
                            pushToast({ tone: 'warning', title: res.message });
                          }
                        }}
                      >
                        ثبت مشاهده دستی
                      </OceanButton>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: CROSS-MODULE RESOURCE LINKS ==================== */}
          {activeTab === 'resources' && (
            <div className="space-y-4">
              <div className="rounded-[16px] border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/25 p-3.5 flex items-start gap-2.5 text-[12.5px] text-[var(--ocean-ink-secondary)]">
                <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                <p>
                  مرز مالکیت ماژول‌ها: اتصال رویداد، برنامه ثبت‌نام، فرم، نظرسنجی، مسابقه یا چالش به این کمپین
                  صرفاً یک پیوند هماهنگی در همین فضای کاری است. لغو یا تکمیل کمپین هرگز رکوردهای ماژول‌های مستقل را تغییر نمی‌دهد و شمارش ثبت‌نام‌ها به‌صورت خودکار بدون دوباره‌شماری انجام می‌شود.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 space-y-2.5">
                  {selectedLinks.length === 0 ? (
                    <OceanEmptyState
                      title="هنوز منبعی به این کمپین متصل نشده است"
                      description="رویدادها، برنامه‌های ثبت‌نام، فرم‌ها، نظرسنجی‌ها، مسابقات و چالش‌های همین فضای کاری را متصل کنید."
                    />
                  ) : (
                    selectedLinks.map((lnk) => (
                      <div
                        key={lnk.id}
                        className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <OceanStatusBadge tone="info" label={RESOURCE_TYPE_LABELS[lnk.resourceType]} />
                            <span className="text-[11.5px] font-medium text-[var(--ocean-ink-muted)]">
                              نقش: {RELATIONSHIP_LABELS[lnk.relationshipType]}
                            </span>
                          </div>
                          <p className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
                            {lnk.resourceTitleSnapshot}
                          </p>
                          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                            شناسه: <span dir="ltr" className="font-mono">{lnk.resourceId}</span> · تاریخ اتصال:{' '}
                            {lnk.attachedAt}
                          </p>
                        </div>
                        <OceanButton
                          size="sm"
                          variant="secondary"
                          disabled={!canManageRole}
                          onClick={() => unlinkCampaignResource(lnk.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>قطع پیوند</span>
                        </OceanButton>
                      </div>
                    ))
                  )}
                </div>

                <div className="rounded-[18px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-4 space-y-3 h-fit">
                  <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-[var(--ocean-primary)]" />
                    <span>اتصال منبع از ماژول‌های فضای کاری</span>
                  </h4>
                  <OceanField label="نوع ماژول">
                    <OceanSelect
                      value={resType}
                      onChange={(e) => {
                        setResType(e.target.value as CampaignResourceType);
                        setResId('');
                      }}
                      options={[
                        { value: 'event', label: 'رویداد (Events)' },
                        { value: 'registrationProgram', label: 'برنامه ثبت‌نام (Registrations)' },
                        { value: 'form', label: 'فرم (Forms)' },
                        { value: 'survey', label: 'نظرسنجی (Surveys)' },
                        { value: 'competition', label: 'مسابقه (Competitions)' },
                        { value: 'challenge', label: 'چالش (Challenges)' },
                      ]}
                    />
                  </OceanField>
                  <OceanField label="انتخاب رکورد همین فضای کاری">
                    <OceanSelect
                      value={resId}
                      onChange={(e) => setResId(e.target.value)}
                      options={[{ value: '', label: 'انتخاب کنید...' }, ...availableResourceOptions]}
                    />
                  </OceanField>
                  <OceanField label="نقش منبع در کمپین">
                    <OceanSelect
                      value={resRelation}
                      onChange={(e) =>
                        setResRelation(e.target.value as CampaignResourceLink['relationshipType'])
                      }
                      options={(
                        Object.keys(RELATIONSHIP_LABELS) as CampaignResourceLink['relationshipType'][]
                      ).map((r) => ({ value: r, label: RELATIONSHIP_LABELS[r] }))}
                    />
                  </OceanField>
                  <OceanButton
                    variant="primary"
                    size="sm"
                    className="w-full"
                    disabled={!canManageRole || !resId}
                    onClick={() => {
                      const res = linkCampaignResource({
                        campaignId: selectedCampaign.id,
                        resourceType: resType,
                        resourceId: resId,
                        relationshipType: resRelation,
                      });
                      if (res.ok) setResId('');
                      else pushToast({ tone: 'warning', title: res.message });
                    }}
                  >
                    <Plus className="w-4 h-4" />
                    <span>اتصال به کمپین</span>
                  </OceanButton>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: ACTIVITIES & DEPENDENCIES ==================== */}
          {activeTab === 'activities' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 space-y-3">
                  <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[var(--ocean-primary)]" />
                    <span>
                      برنامه اجرایی و فعالیت‌های کمپین ({toPersianDigits(selectedActivities.length)})
                    </span>
                  </h3>
                  {selectedActivities.length === 0 ? (
                    <OceanEmptyState
                      title="فعالیتی ثبت نشده است"
                      description="گام‌های اجرایی کمپین و وابستگی‌های بین آن‌ها را از فرم کنار تعریف کنید."
                    />
                  ) : (
                    selectedActivities.map((act) => {
                      const blockers = getActivityBlockingPredecessors(
                        act.id,
                        selectedActivities,
                        selectedDeps
                      );
                      const isOverdue =
                        act.status !== 'completed' &&
                        act.status !== 'cancelled' &&
                        act.scheduledAt < todayIso;
                      return (
                        <div
                          key={act.id}
                          className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-4 space-y-2.5"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <OceanStatusBadge
                                  tone={ACTIVITY_STATUS_META[act.status].tone}
                                  label={ACTIVITY_STATUS_META[act.status].label}
                                />
                                <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                                  {ACTIVITY_TYPE_LABELS[act.activityType]}
                                </span>
                                {isOverdue && <OceanStatusBadge tone="danger" label="دارای تأخیر" />}
                                {blockers.length > 0 && act.status !== 'completed' && (
                                  <OceanStatusBadge
                                    tone="warning"
                                    label={`مسدود توسط: ${blockers[0].title}`}
                                  />
                                )}
                              </div>
                              <p className="text-[13.5px] font-bold text-[var(--ocean-ink)]">{act.title}</p>
                              {act.description && (
                                <p className="text-[12.5px] text-[var(--ocean-ink-secondary)]">
                                  {act.description}
                                </p>
                              )}
                              <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                                مسئول: {act.assignedUserName} · تاریخ برنامه:{' '}
                                <span dir="ltr">{act.scheduledAt}</span>
                                {act.completionNotes ? ` · گزارش تکمیل: ${act.completionNotes}` : ''}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              {act.status === 'planned' && (
                                <OceanButton
                                  size="sm"
                                  variant="secondary"
                                  disabled={!canManageRole}
                                  onClick={() => updateCampaignActivityStatus(act.id, 'in_progress')}
                                >
                                  شروع اجرا
                                </OceanButton>
                              )}
                              {(act.status === 'planned' || act.status === 'in_progress') && (
                                <OceanButton
                                  size="sm"
                                  variant="primary"
                                  disabled={!canManageRole}
                                  onClick={() =>
                                    updateCampaignActivityStatus(
                                      act.id,
                                      'completed',
                                      'تکمیل تأییدشده توسط مدیر کمپین'
                                    )
                                  }
                                >
                                  تکمیل
                                </OceanButton>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}

                  {/* Active Dependencies List */}
                  {selectedDeps.length > 0 && (
                    <div className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-4 space-y-2">
                      <h4 className="text-[13px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
                        <GitBranch className="w-4 h-4 text-[var(--ocean-primary)]" />
                        <span>وابستگی‌های فعال بین فعالیت‌ها (محافظت‌شده در برابر چرخه)</span>
                      </h4>
                      <div className="space-y-1.5">
                        {selectedDeps.map((d) => {
                          const pred = selectedActivities.find((a) => a.id === d.predecessorActivityId);
                          const succ = selectedActivities.find((a) => a.id === d.successorActivityId);
                          return (
                            <div
                              key={d.id}
                              className="flex items-center justify-between gap-2 text-[12.5px] rounded-xl bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)] px-3 py-2"
                            >
                              <span>
                                <strong>{pred?.title ?? d.predecessorActivityId}</strong>
                                <span className="mx-2 text-[var(--ocean-primary)]">← پیش‌نیاز برای ←</span>
                                <strong>{succ?.title ?? d.successorActivityId}</strong>
                              </span>
                              <OceanButton
                                size="sm"
                                variant="ghost"
                                disabled={!canManageRole}
                                onClick={() => removeCampaignActivityDependency(d.id)}
                              >
                                حذف
                              </OceanButton>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Create Activity & Add Dependency Forms */}
                <div className="space-y-4">
                  <div className="rounded-[18px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-4 space-y-3">
                    <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">ثبت فعالیت جدید</h4>
                    <OceanField label="عنوان فعالیت">
                      <OceanInput
                        value={actTitle}
                        onChange={(e) => setActTitle(e.target.value)}
                        placeholder="مثلاً انتشار پیام یادآور نهایی"
                      />
                    </OceanField>
                    <OceanField label="نوع فعالیت">
                      <OceanSelect
                        value={actType}
                        onChange={(e) => setActType(e.target.value as CampaignActivityType)}
                        options={(Object.keys(ACTIVITY_TYPE_LABELS) as CampaignActivityType[]).map((t) => ({
                          value: t,
                          label: ACTIVITY_TYPE_LABELS[t],
                        }))}
                      />
                    </OceanField>
                    <OceanField label="تاریخ برنامه‌ریزی">
                      <OceanInput
                        type="date"
                        dir="ltr"
                        value={actDate}
                        onChange={(e) => setActDate(e.target.value)}
                      />
                    </OceanField>
                    <OceanField label="توضیحات">
                      <OceanTextarea
                        rows={2}
                        value={actDesc}
                        onChange={(e) => setActDesc(e.target.value)}
                        placeholder="شرح کوتاه اجرا"
                      />
                    </OceanField>
                    <label className="flex items-center gap-2 text-[12px] text-[var(--ocean-ink-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={actException}
                        onChange={(e) => setActException(e.target.checked)}
                        className="accent-[#2563EB]"
                      />
                      <span>مجوز استثنای تاریخ خارج از بازه کمپین</span>
                    </label>
                    <OceanButton
                      variant="primary"
                      size="sm"
                      className="w-full"
                      disabled={!canManageRole}
                      onClick={() => {
                        const res = createCampaignActivity({
                          campaignId: selectedCampaign.id,
                          title: actTitle,
                          description: actDesc,
                          activityType: actType,
                          scheduledAt: actDate,
                          scheduleExceptionApproved: actException,
                        });
                        if (res.ok) {
                          setActTitle('');
                          setActDesc('');
                        } else {
                          pushToast({ tone: 'warning', title: res.message });
                        }
                      }}
                    >
                      <Plus className="w-4 h-4" />
                      <span>افزودن فعالیت</span>
                    </OceanButton>
                  </div>

                  {selectedActivities.length >= 2 && (
                    <div className="rounded-[18px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-4 space-y-3">
                      <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
                        تعریف وابستگی بین فعالیت‌ها
                      </h4>
                      <OceanField label="فعالیت پیش‌نیاز">
                        <OceanSelect
                          value={depPredId}
                          onChange={(e) => setDepPredId(e.target.value)}
                          options={[
                            { value: '', label: 'انتخاب پیش‌نیاز...' },
                            ...selectedActivities.map((a) => ({ value: a.id, label: a.title })),
                          ]}
                        />
                      </OceanField>
                      <OceanField label="فعالیت وابسته (بعدی)">
                        <OceanSelect
                          value={depSuccId}
                          onChange={(e) => setDepSuccId(e.target.value)}
                          options={[
                            { value: '', label: 'انتخاب فعالیت بعدی...' },
                            ...selectedActivities.map((a) => ({ value: a.id, label: a.title })),
                          ]}
                        />
                      </OceanField>
                      <OceanButton
                        variant="secondary"
                        size="sm"
                        className="w-full"
                        disabled={!canManageRole || !depPredId || !depSuccId}
                        onClick={() => {
                          const res = addCampaignActivityDependency({
                            campaignId: selectedCampaign.id,
                            predecessorActivityId: depPredId,
                            successorActivityId: depSuccId,
                            dependencyType: 'finish_to_start',
                          });
                          if (res.ok) {
                            setDepPredId('');
                            setDepSuccId('');
                          }
                        }}
                      >
                        <GitBranch className="w-4 h-4" />
                        <span>ثبت وابستگی (Finish-to-Start)</span>
                      </OceanButton>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 4: AUDIENCES, SEGMENTATION & CONSENT ==================== */}
          {activeTab === 'audiences' && (
            <div className="space-y-5">
              <div className="rounded-[16px] border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-3.5 flex items-start gap-2.5 text-[12.5px] text-[var(--ocean-ink-secondary)]">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p>
                  حفظ حریم خصوصی و رضایت: پاسخ‌های نظرسنجی ناشناس (بدون شناسه شرکت‌کننده) هرگز به عنوان مخاطب قابل‌شناسایی در سگمنت‌ها وارد نمی‌شوند. همچنین ثبت‌نام در رویداد به‌صورت خودکار رضایت بازاریابی (Opt-in) ایجاد نمی‌کند و مخاطبان Opt-out از بازمحاسبه سگمنت‌های بازاریابی کنار گذاشته می‌شوند.
                </p>
              </div>

              {/* Attached Audiences */}
              <div className="space-y-2.5">
                <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">
                  گروه‌های مخاطب متصل به این کمپین (اندازه نهایی پس از اعمال استثنا:{' '}
                  {toPersianDigits(selectedMetrics.audienceSize)} نفر)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {selectedCampaignAudiences.map((ca) => {
                    const aud = wsAudiences.find((a) => a.id === ca.audienceId);
                    const memberCount =
                      ca.associationType === 'snapshot' && ca.snapshotMemberIds
                        ? ca.snapshotMemberIds.length
                        : wsAudienceMemberships.filter((m) => m.audienceId === ca.audienceId && !m.removedAt)
                            .length;
                    return (
                      <div
                        key={ca.id}
                        className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <OceanStatusBadge
                              tone={ca.associationType === 'exclusion' ? 'danger' : 'info'}
                              label={
                                ca.associationType === 'primary'
                                  ? 'مخاطب اصلی'
                                  : ca.associationType === 'secondary'
                                    ? 'مخاطب ثانویه'
                                    : ca.associationType === 'exclusion'
                                      ? 'فهرست استثنا'
                                      : 'اسنپ‌شات ثابت'
                              }
                            />
                            <span className="text-[12px] font-semibold tabular-nums">
                              {toPersianDigits(memberCount)} عضو
                            </span>
                          </div>
                          <p className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
                            {aud?.name ?? ca.audienceId}
                          </p>
                        </div>
                        <OceanButton
                          size="sm"
                          variant="ghost"
                          disabled={!canManageRole}
                          onClick={() => detachAudienceFromCampaign(ca.id)}
                        >
                          حذف اتصال
                        </OceanButton>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Reusable Workspace Audiences + Create Segment + Attach */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 space-y-3">
                  <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
                    مخزن مخاطبان و سگمنت‌های فضای کاری ({toPersianDigits(wsAudiences.length)})
                  </h4>
                  {wsAudiences.map((aud) => {
                    const members = wsAudienceMemberships.filter(
                      (m) => m.audienceId === aud.id && !m.removedAt
                    );
                    return (
                      <div
                        key={aud.id}
                        className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <OceanStatusBadge
                                tone={aud.selectionMode === 'dynamic' ? 'info' : 'neutral'}
                                label={
                                  aud.selectionMode === 'dynamic' ? 'سگمنت پویا (Dynamic)' : 'فهرست ثابت'
                                }
                              />
                              {aud.requireMarketingConsent && (
                                <OceanStatusBadge tone="success" label="الزام رضایت بازاریابی" />
                              )}
                            </div>
                            <p className="text-[13.5px] font-bold text-[var(--ocean-ink)] mt-1">{aud.name}</p>
                            <p className="text-[12px] text-[var(--ocean-ink-muted)]">{aud.description}</p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {aud.selectionMode === 'dynamic' && (
                              <OceanButton
                                size="sm"
                                variant="secondary"
                                disabled={!canManageRole}
                                onClick={() => refreshDynamicAudience(aud.id)}
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>بازمحاسبه</span>
                              </OceanButton>
                            )}
                            <OceanButton
                              size="sm"
                              variant="primary"
                              disabled={!canManageRole}
                              onClick={() =>
                                attachAudienceToCampaign({
                                  campaignId: selectedCampaign.id,
                                  audienceId: aud.id,
                                  associationType: 'snapshot',
                                })
                              }
                            >
                              اتصال اسنپ‌شات
                            </OceanButton>
                          </div>
                        </div>
                        <div className="text-[12px] text-[var(--ocean-ink-secondary)] flex flex-wrap gap-1.5 pt-1">
                          <span className="font-semibold">اعضا ({toPersianDigits(members.length)}):</span>
                          {members.length === 0 ? (
                            <span className="text-[var(--ocean-ink-muted)]">بدون عضو واجد شرایط</span>
                          ) : (
                            members.map((m) => (
                              <span
                                key={m.id}
                                className="rounded-lg bg-[var(--ocean-surface-alt)] border border-[var(--ocean-border-subtle)] px-2 py-0.5"
                              >
                                {m.displayName}
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Consent Management Table */}
                  <div className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-4 space-y-3">
                    <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
                      مدیریت رضایت و ترجیحات ارتباطی شرکت‌کنندگان (Opt-in / Opt-out)
                    </h4>
                    <div className="divide-y divide-[var(--ocean-border-subtle)]">
                      {repo.participants.map((p) => {
                        const consent = wsParticipantConsents.find(
                          (c) => c.participantId === p.id && c.purpose === 'marketing'
                        );
                        const isOptedIn = consent?.status === 'opted_in';
                        const isOptedOut = consent?.status === 'opted_out';
                        return (
                          <div
                            key={p.id}
                            className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12.5px]"
                          >
                            <div>
                              <span className="font-semibold text-[var(--ocean-ink)]">{p.fullName}</span>
                              <span className="mx-2 text-[var(--ocean-ink-muted)]">·</span>
                              <span dir="ltr" className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                                {p.email}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <OceanStatusBadge
                                tone={isOptedIn ? 'success' : isOptedOut ? 'danger' : 'neutral'}
                                label={
                                  isOptedIn
                                    ? 'دارای رضایت (Opt-in)'
                                    : isOptedOut
                                      ? 'لغو رضایت (Opt-out)'
                                      : 'ثبت‌نشده (بدون رضایت بازاریابی)'
                                }
                              />
                              <OceanButton
                                size="sm"
                                variant="secondary"
                                disabled={!canManageRole}
                                onClick={() =>
                                  upsertParticipantConsent({
                                    participantId: p.id,
                                    purpose: 'marketing',
                                    status: isOptedIn ? 'opted_out' : 'opted_in',
                                    channelPreferences: ['email', 'in_app'],
                                  })
                                }
                              >
                                {isOptedIn ? 'تبدیل به Opt-out' : 'ثبت Opt-in'}
                              </OceanButton>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Create Audience / Segment + Attach Panel */}
                <div className="space-y-4">
                  <div className="rounded-[18px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-4 space-y-3">
                    <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
                      ساخت گروه مخاطب یا سگمنت پویا
                    </h4>
                    <OceanField label="نام گروه مخاطب">
                      <OceanInput
                        value={audName}
                        onChange={(e) => setAudName(e.target.value)}
                        placeholder="مثلاً ثبت‌نام‌شدگان تأییدشده رویداد"
                      />
                    </OceanField>
                    <OceanField label="حالت انتخاب">
                      <OceanSelect
                        value={audMode}
                        onChange={(e) => setAudMode(e.target.value as AudienceSelectionMode)}
                        options={[
                          { value: 'dynamic', label: 'سگمنت پویا (Dynamic)' },
                          { value: 'static', label: 'فهرست ثابت (Static)' },
                        ]}
                      />
                    </OceanField>
                    <OceanField label="منبع مخاطبان">
                      <OceanSelect
                        value={audType}
                        onChange={(e) => setAudType(e.target.value as AudienceType)}
                        options={[
                          { value: 'event_registrants', label: 'ثبت‌نام‌شدگان رویداد' },
                          { value: 'event_attendees', label: 'حاضران رویداد' },
                          { value: 'competition_participants', label: 'شرکت‌کنندگان مسابقه' },
                          { value: 'challenge_participants', label: 'شرکت‌کنندگان چالش' },
                          { value: 'manual_selection', label: 'انتخاب دستی' },
                        ]}
                      />
                    </OceanField>
                    {audMode === 'dynamic' && (
                      <>
                        <OceanField label="منطق ترکیب شروط">
                          <OceanSelect
                            value={audLogic}
                            onChange={(e) => setAudLogic(e.target.value as 'AND' | 'OR')}
                            options={[
                              { value: 'AND', label: 'همه شروط (AND)' },
                              { value: 'OR', label: 'حداقل یک شرط (OR)' },
                            ]}
                          />
                        </OceanField>
                        <OceanField label="فیلد سگمنت">
                          <OceanSelect
                            value={audCondField}
                            onChange={(e) => setAudCondField(e.target.value as SegmentFieldKey)}
                            options={(Object.keys(SEGMENT_FIELD_LABELS) as SegmentFieldKey[]).map((fk) => ({
                              value: fk,
                              label: SEGMENT_FIELD_LABELS[fk],
                            }))}
                          />
                        </OceanField>
                        <OceanField label="مقدار شرط">
                          <OceanInput
                            dir="ltr"
                            value={audCondValue}
                            onChange={(e) => setAudCondValue(e.target.value)}
                            placeholder="approved"
                          />
                        </OceanField>
                      </>
                    )}
                    <label className="flex items-center gap-2 text-[12px] text-[var(--ocean-ink-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={audRequireConsent}
                        onChange={(e) => setAudRequireConsent(e.target.checked)}
                        className="accent-[#2563EB]"
                      />
                      <span>الزام به داشتن رضایت بازاریابی فعال (Opt-in)</span>
                    </label>
                    <OceanButton
                      variant="primary"
                      size="sm"
                      className="w-full"
                      disabled={!canManageRole}
                      onClick={() => {
                        const conditions: AudienceSegmentCondition[] =
                          audMode === 'dynamic'
                            ? [
                                {
                                  id: `sc-${Date.now()}`,
                                  field: audCondField,
                                  operator: 'equals',
                                  value: audCondValue,
                                },
                              ]
                            : [];
                        const res = createAudience({
                          name: audName,
                          description:
                            audMode === 'dynamic'
                              ? `سگمنت پویا (${audLogic}): ${audCondField} = ${audCondValue}`
                              : 'فهرست ثابت مخاطبان فضای کاری',
                          audienceType: audType,
                          selectionMode: audMode,
                          segmentLogic: audLogic,
                          segmentConditions: conditions,
                          requireMarketingConsent: audRequireConsent,
                        });
                        if (res.ok) setAudName('');
                        else pushToast({ tone: 'warning', title: res.message });
                      }}
                    >
                      <Plus className="w-4 h-4" />
                      <span>ایجاد گروه مخاطب</span>
                    </OceanButton>
                  </div>

                  <div className="rounded-[18px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-4 space-y-3">
                    <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
                      اتصال گروه مخاطب به کمپین
                    </h4>
                    <OceanField label="گروه مخاطب">
                      <OceanSelect
                        value={attachAudId}
                        onChange={(e) => setAttachAudId(e.target.value)}
                        options={[
                          { value: '', label: 'انتخاب کنید...' },
                          ...wsAudiences.map((a) => ({ value: a.id, label: a.name })),
                        ]}
                      />
                    </OceanField>
                    <OceanField label="نوع اتصال">
                      <OceanSelect
                        value={attachAudType}
                        onChange={(e) =>
                          setAttachAudType(e.target.value as CampaignAudience['associationType'])
                        }
                        options={[
                          { value: 'primary', label: 'مخاطب اصلی (Primary)' },
                          { value: 'secondary', label: 'مخاطب ثانویه (Secondary)' },
                          { value: 'exclusion', label: 'فهرست استثنا (Exclusion)' },
                          { value: 'snapshot', label: 'اسنپ‌شات ثابت (Snapshot)' },
                        ]}
                      />
                    </OceanField>
                    <OceanButton
                      variant="secondary"
                      size="sm"
                      className="w-full"
                      disabled={!canManageRole || !attachAudId}
                      onClick={() => {
                        const res = attachAudienceToCampaign({
                          campaignId: selectedCampaign.id,
                          audienceId: attachAudId,
                          associationType: attachAudType,
                        });
                        if (!res.ok) pushToast({ tone: 'warning', title: res.message });
                      }}
                    >
                      اتصال به کمپین
                    </OceanButton>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 5: PLANNED COMMUNICATIONS ==================== */}
          {activeTab === 'communications' && (
            <div className="space-y-4">
              <div className="rounded-[16px] border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/25 p-3.5 flex items-start gap-2.5 text-[12.5px] text-[var(--ocean-ink-secondary)]">
                <MessageSquare className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                <p>
                  شفافیت ارسال: در نسخه مرورگر، ارسال واقعی ایمیل، پیامک یا پست شبکه اجتماعی انجام نمی‌شود. وضعیت‌ها به صراحت بین «ارسال شبیه‌سازی‌شده (Demo)» و «اجرای دستی تکمیل‌شده» تفکیک می‌شوند.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 space-y-3">
                  {selectedComms.length === 0 ? (
                    <OceanEmptyState
                      title="ارتباط برنامه‌ریزی‌شده‌ای ثبت نشده است"
                      description="پیش‌نویس پیام‌ها و زمان‌بندی اطلاع‌رسانی کمپین را از فرم کنار تعریف کنید."
                    />
                  ) : (
                    selectedComms.map((cm) => {
                      const aud = wsAudiences.find((a) => a.id === cm.audienceId);
                      return (
                        <div
                          key={cm.id}
                          className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <OceanStatusBadge tone="info" label={CHANNEL_LABELS[cm.channel]} />
                              <OceanStatusBadge
                                tone={
                                  cm.approvalStatus === 'approved'
                                    ? 'success'
                                    : cm.approvalStatus === 'rejected'
                                      ? 'danger'
                                      : 'warning'
                                }
                                label={
                                  cm.approvalStatus === 'approved'
                                    ? 'تأییدشده'
                                    : cm.approvalStatus === 'rejected'
                                      ? 'ردشده'
                                      : 'در انتظار تأیید'
                                }
                              />
                              <OceanStatusBadge
                                tone={
                                  cm.deliveryStatus === 'manual_completed'
                                    ? 'success'
                                    : cm.deliveryStatus === 'simulated_sent'
                                      ? 'info'
                                      : 'neutral'
                                }
                                label={
                                  cm.deliveryStatus === 'simulated_sent'
                                    ? 'ارسال شبیه‌سازی‌شده (Demo)'
                                    : cm.deliveryStatus === 'manual_completed'
                                      ? 'اجرای دستی تکمیل‌شده'
                                      : 'برنامه‌ریزی‌شده'
                                }
                              />
                            </div>
                            <span dir="ltr" className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                              {cm.scheduledAt}
                            </span>
                          </div>
                          <p className="text-[13.5px] font-bold text-[var(--ocean-ink)]">{cm.title}</p>
                          <p className="text-[12.5px] text-[var(--ocean-ink-secondary)] leading-relaxed">
                            {cm.messageDraft}
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--ocean-border-subtle)] text-[12px]">
                            <span className="text-[var(--ocean-ink-muted)]">
                              مخاطب هدف: {aud?.name ?? 'عمومی / بدون سگمنت'}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {cm.approvalStatus !== 'approved' && (
                                <OceanButton
                                  size="sm"
                                  variant="secondary"
                                  disabled={!canReviewRole && !canManageRole}
                                  onClick={() => updateCommunicationApproval(cm.id, 'approved')}
                                >
                                  تأیید پیام
                                </OceanButton>
                              )}
                              {cm.deliveryStatus === 'planned' && cm.approvalStatus === 'approved' && (
                                <OceanButton
                                  size="sm"
                                  variant="primary"
                                  disabled={!canManageRole}
                                  onClick={() => markCommunicationSimulatedSent(cm.id)}
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  <span>شبیه‌سازی ارسال</span>
                                </OceanButton>
                              )}
                              {cm.deliveryStatus === 'planned' && (
                                <OceanButton
                                  size="sm"
                                  variant="secondary"
                                  disabled={!canManageRole}
                                  onClick={() => markCommunicationManualCompleted(cm.id)}
                                >
                                  <FileCheck2 className="w-3.5 h-3.5" />
                                  <span>ثبت اجرای دستی</span>
                                </OceanButton>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="rounded-[18px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-4 space-y-3 h-fit">
                  <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">ثبت ارتباط برنامه‌ریزی‌شده</h4>
                  <OceanField label="عنوان پیام">
                    <OceanInput
                      value={commTitle}
                      onChange={(e) => setCommTitle(e.target.value)}
                      placeholder="مثلاً یادآور ثبت‌نام رویداد"
                    />
                  </OceanField>
                  <OceanField label="کانال ارتباطی">
                    <OceanSelect
                      value={commChannel}
                      onChange={(e) => setCommChannel(e.target.value as CommunicationChannel)}
                      options={(Object.keys(CHANNEL_LABELS) as CommunicationChannel[]).map((ch) => ({
                        value: ch,
                        label: CHANNEL_LABELS[ch],
                      }))}
                    />
                  </OceanField>
                  <OceanField label="گروه مخاطب هدف">
                    <OceanSelect
                      value={commAudienceId}
                      onChange={(e) => setCommAudienceId(e.target.value)}
                      options={[
                        { value: '', label: 'انتخاب مخاطب (اختیاری)...' },
                        ...wsAudiences.map((a) => ({ value: a.id, label: a.name })),
                      ]}
                    />
                  </OceanField>
                  <OceanField label="تاریخ برنامه">
                    <OceanInput
                      type="date"
                      dir="ltr"
                      value={commDate}
                      onChange={(e) => setCommDate(e.target.value)}
                    />
                  </OceanField>
                  <OceanField label="متن پیش‌نویس پیام">
                    <OceanTextarea
                      rows={3}
                      value={commDraft}
                      onChange={(e) => setCommDraft(e.target.value)}
                      placeholder="متن پیام اطلاع‌رسانی..."
                    />
                  </OceanField>
                  <OceanButton
                    variant="primary"
                    size="sm"
                    className="w-full"
                    disabled={!canManageRole}
                    onClick={() => {
                      const res = createCampaignCommunication({
                        campaignId: selectedCampaign.id,
                        title: commTitle,
                        messageDraft: commDraft,
                        purpose: 'اطلاع‌رسانی کمپین',
                        audienceId: commAudienceId || null,
                        channel: commChannel,
                        scheduledAt: commDate,
                      });
                      if (res.ok) {
                        setCommTitle('');
                        setCommDraft('');
                      } else {
                        pushToast({ tone: 'warning', title: res.message });
                      }
                    }}
                  >
                    <Plus className="w-4 h-4" />
                    <span>ثبت پیش‌نویس ارتباط</span>
                  </OceanButton>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 6: BUDGET, PLANNING EXPENSES & TEAM ==================== */}
          {activeTab === 'budget_team' && (
            <div className="space-y-5">
              <div className="rounded-[16px] border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/25 p-3.5 flex items-start gap-2.5 text-[12.5px] text-[var(--ocean-ink-secondary)]">
                <Wallet className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                <p>
                  مرز ماژول مالی: مبالغ بودجه و هزینه‌های این بخش به عدد صحیح «تومان» و صرفاً برای برنامه‌ریزی و کنترل بودجه کمپین نگهداری می‌شوند و هیچ سند یا تراکنش خودکاری در دفتر کل ماژول مالی ایجاد نمی‌کنند.
                </p>
              </div>

              {/* Budget Summary */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-3.5">
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">بودجه برنامه‌ریزی‌شده</p>
                  <p className="text-[16px] font-bold tabular-nums text-[var(--ocean-ink)] mt-1">
                    {formatToman(selectedBudgetSummary.plannedAmountToman)}
                  </p>
                </div>
                <div className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-3.5">
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">بودجه مصوب</p>
                  <p className="text-[16px] font-bold tabular-nums text-[var(--ocean-ink)] mt-1">
                    {selectedBudgetSummary.approvedAmountToman !== null
                      ? formatToman(selectedBudgetSummary.approvedAmountToman)
                      : 'در انتظار تصویب'}
                  </p>
                </div>
                <div className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-3.5">
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">هزینه‌های ثبت‌شده</p>
                  <p className="text-[16px] font-bold tabular-nums text-[#2563EB] mt-1">
                    {formatToman(selectedBudgetSummary.recordedExpensesToman)}
                  </p>
                </div>
                <div className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-3.5">
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">باقیمانده / انحراف</p>
                  <p
                    className={`text-[16px] font-bold tabular-nums mt-1 ${
                      selectedBudgetSummary.varianceToman < 0 ? 'text-rose-600' : 'text-emerald-600'
                    }`}
                  >
                    {formatToman(selectedBudgetSummary.varianceToman)}
                  </p>
                </div>
              </div>

              <CampaignProgressBar
                label="نرخ مصرف بودجه برنامه‌ریزی‌شده"
                usedText={formatToman(selectedBudgetSummary.recordedExpensesToman)}
                limitText={formatToman(selectedBudgetSummary.plannedAmountToman)}
                percent={selectedBudgetSummary.utilizationPercent}
                danger={selectedBudgetSummary.varianceToman < 0}
              />

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Expenses List & Team List */}
                <div className="lg:col-span-2 space-y-4">
                  <div className="space-y-2.5">
                    <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
                      فهرست هزینه‌های برنامه‌ریزی کمپین ({toPersianDigits(selectedExpenses.length)})
                    </h4>
                    {selectedExpenses.length === 0 ? (
                      <OceanEmptyState
                        title="هزینه‌ای ثبت نشده است"
                        description="هزینه‌های کمپین یا تعدیل/برگشت‌های مجاز را از فرم کنار ثبت کنید."
                      />
                    ) : (
                      selectedExpenses.map((exp) => (
                        <div
                          key={exp.id}
                          className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <OceanStatusBadge
                                tone={
                                  exp.status === 'approved'
                                    ? 'success'
                                    : exp.status === 'rejected'
                                      ? 'danger'
                                      : 'info'
                                }
                                label={
                                  exp.status === 'approved'
                                    ? 'تأییدشده'
                                    : exp.status === 'rejected'
                                      ? 'ردشده'
                                      : 'ثبت‌شده'
                                }
                              />
                              <span className="text-[12px] font-semibold text-[var(--ocean-ink)]">
                                {exp.category}
                              </span>
                              {exp.isAdjustmentReversal && (
                                <OceanStatusBadge tone="warning" label="تعدیل / برگشت" />
                              )}
                            </div>
                            <p className="text-[13px] text-[var(--ocean-ink-secondary)]">{exp.description}</p>
                            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                              ثبت‌کننده: {exp.createdByName} · تاریخ: <span dir="ltr">{exp.incurredAt}</span>
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold tabular-nums text-[13.5px] text-[var(--ocean-ink)]">
                              {formatToman(exp.amountToman)}
                            </span>
                            {exp.status === 'recorded' && (
                              <OceanButton
                                size="sm"
                                variant="secondary"
                                disabled={!canReviewRole && !canManageRole}
                                onClick={() => updateCampaignExpenseStatus(exp.id, 'approved')}
                              >
                                تأیید
                              </OceanButton>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Campaign Team Responsibilities */}
                  <div className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-4 space-y-3">
                    <div>
                      <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">تیم و مسئولیت‌های کمپین</h4>
                      <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                        عضویت در تیم کمپین صرفاً مسئولیت اجرایی در این کمپین است و دسترسی جدیدی به فضای کاری ایجاد نمی‌کند.
                      </p>
                    </div>
                    <div className="divide-y divide-[var(--ocean-border-subtle)]">
                      {selectedTeam.map((tm) => (
                        <div key={tm.id} className="py-2 flex items-center justify-between gap-2 text-[12.5px]">
                          <div>
                            <span className="font-semibold text-[var(--ocean-ink)]">{tm.userName}</span>
                            <span className="mx-2 text-[var(--ocean-ink-muted)]">·</span>
                            <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">{tm.assignedAt}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <OceanStatusBadge tone="info" label={TEAM_ROLE_LABELS[tm.role]} />
                            {tm.role !== 'owner' && (
                              <OceanButton
                                size="sm"
                                variant="ghost"
                                disabled={!canManageRole}
                                onClick={() => removeCampaignMember(tm.id)}
                              >
                                حذف
                              </OceanButton>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Budget Update, Record Expense & Add Team Member Forms */}
                <div className="space-y-4">
                  <div className="rounded-[18px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-4 space-y-3">
                    <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">ثبت هزینه برنامه‌ریزی کمپین</h4>
                    <OceanField label="دسته‌بندی هزینه">
                      <OceanInput value={expCategory} onChange={(e) => setExpCategory(e.target.value)} />
                    </OceanField>
                    <OceanField label="شرح هزینه">
                      <OceanInput
                        value={expDesc}
                        onChange={(e) => setExpDesc(e.target.value)}
                        placeholder="مثلاً طراحی بنر اطلاع‌رسانی"
                      />
                    </OceanField>
                    <OceanField label="مبلغ (تومان صحیح)">
                      <OceanInput
                        type="number"
                        dir="ltr"
                        value={expAmount}
                        onChange={(e) => setExpAmount(e.target.value)}
                        placeholder="2500000"
                      />
                    </OceanField>
                    <label className="flex items-center gap-2 text-[12px] text-[var(--ocean-ink-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={expIsReversal}
                        onChange={(e) => setExpIsReversal(e.target.checked)}
                        className="accent-[#2563EB]"
                      />
                      <span>ثبت به عنوان تعدیل یا برگشت هزینه (مجوز مبلغ منفی)</span>
                    </label>
                    <OceanButton
                      variant="primary"
                      size="sm"
                      className="w-full"
                      disabled={!canManageRole}
                      onClick={() => {
                        const res = recordCampaignExpense({
                          campaignId: selectedCampaign.id,
                          category: expCategory,
                          description: expDesc,
                          amountToman: Number(expAmount),
                          isAdjustmentReversal: expIsReversal,
                          incurredAt: todayIso,
                        });
                        if (res.ok) {
                          setExpDesc('');
                          setExpAmount('');
                          setExpIsReversal(false);
                        }
                      }}
                    >
                      <Plus className="w-4 h-4" />
                      <span>ثبت هزینه</span>
                    </OceanButton>
                  </div>

                  <div className="rounded-[18px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-4 space-y-3">
                    <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">تنظیم سقف بودجه</h4>
                    <OceanField label="بودجه برنامه‌ریزی (تومان)">
                      <OceanInput
                        type="number"
                        dir="ltr"
                        value={editPlannedBudget}
                        onChange={(e) => setEditPlannedBudget(e.target.value)}
                        placeholder={String(selectedBudgetSummary.plannedAmountToman)}
                      />
                    </OceanField>
                    <OceanField label="بودجه مصوب (اختیاری)">
                      <OceanInput
                        type="number"
                        dir="ltr"
                        value={editApprovedBudget}
                        onChange={(e) => setEditApprovedBudget(e.target.value)}
                        placeholder={String(selectedBudgetSummary.approvedAmountToman ?? '')}
                      />
                    </OceanField>
                    <OceanButton
                      variant="secondary"
                      size="sm"
                      className="w-full"
                      disabled={!canManageRole}
                      onClick={() => {
                        const planned = editPlannedBudget
                          ? Number(editPlannedBudget)
                          : selectedBudgetSummary.plannedAmountToman;
                        const approved = editApprovedBudget ? Number(editApprovedBudget) : null;
                        updateCampaignBudget({
                          campaignId: selectedCampaign.id,
                          plannedAmountToman: planned,
                          approvedAmountToman: approved,
                          status: approved !== null ? 'approved' : 'revised',
                        });
                      }}
                    >
                      ذخیره بودجه
                    </OceanButton>
                  </div>

                  {workspaceScopedMembers.length > 0 && (
                    <div className="rounded-[18px] border border-[var(--ocean-border)] bg-[var(--ocean-surface-alt)] p-4 space-y-3">
                      <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">افزودن عضو به تیم کمپین</h4>
                      <OceanField label="عضو فضای کاری">
                        <OceanSelect
                          value={memberUserId}
                          onChange={(e) => setMemberUserId(e.target.value)}
                          options={[
                            { value: '', label: 'انتخاب عضو...' },
                            ...workspaceScopedMembers.map((m) => ({
                              value: m.userId,
                              label: `${m.fullName} (${m.workspaceRoleTitle})`,
                            })),
                          ]}
                        />
                      </OceanField>
                      <OceanField label="نقش در کمپین">
                        <OceanSelect
                          value={memberRole}
                          onChange={(e) => setMemberRole(e.target.value as CampaignTeamRole)}
                          options={(Object.keys(TEAM_ROLE_LABELS) as CampaignTeamRole[]).map((r) => ({
                            value: r,
                            label: TEAM_ROLE_LABELS[r],
                          }))}
                        />
                      </OceanField>
                      <OceanButton
                        variant="secondary"
                        size="sm"
                        className="w-full"
                        disabled={!canManageRole || !memberUserId}
                        onClick={() => {
                          const found = workspaceScopedMembers.find((m) => m.userId === memberUserId);
                          if (!found) return;
                          const res = addCampaignMember({
                            campaignId: selectedCampaign.id,
                            userId: found.userId,
                            userName: found.fullName,
                            role: memberRole,
                          });
                          if (!res.ok) pushToast({ tone: 'warning', title: res.message });
                        }}
                      >
                        افزودن به تیم کمپین
                      </OceanButton>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 7: TEMPLATES & HISTORY ==================== */}
          {activeTab === 'templates_history' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Reusable Campaign Templates */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[var(--ocean-primary)]" />
                    <span>قالب‌های قابل تکرار کمپین</span>
                  </h3>
                  <OceanButton
                    size="sm"
                    variant="secondary"
                    disabled={!canManageRole}
                    onClick={() => {
                      setSaveTplName(`قالب: ${selectedCampaign.name}`);
                      setSaveTplOpen(true);
                    }}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>ذخیره این کمپین به عنوان قالب</span>
                  </OceanButton>
                </div>

                {wsCampaignTemplates.filter((t) => !t.archived).length === 0 ? (
                  <OceanEmptyState
                    title="قالبی در این فضای کاری ذخیره نشده است"
                    description="ساختار اهداف و فعالیت‌های یک کمپین موفق را بدون کپی شرکت‌کنندگان به عنوان قالب ذخیره کنید."
                  />
                ) : (
                  wsCampaignTemplates
                    .filter((t) => !t.archived)
                    .map((tpl) => (
                      <div
                        key={tpl.id}
                        className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-4 space-y-2.5"
                      >
                        <div>
                          <OceanStatusBadge tone="info" label={CAMPAIGN_TYPE_LABELS[tpl.campaignType]} />
                          <p className="text-[13.5px] font-bold text-[var(--ocean-ink)] mt-1">{tpl.name}</p>
                          <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">{tpl.description}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[var(--ocean-ink-secondary)]">
                          <span>{toPersianDigits(tpl.defaultGoals.length)} هدف پیش‌فرض</span>
                          <span>·</span>
                          <span>{toPersianDigits(tpl.activityDefinitions.length)} فعالیت</span>
                          <span>·</span>
                          <span>
                            {toPersianDigits(tpl.dependencyDefinitions.length)} وابستگی (نگاشت خودکار شناسه)
                          </span>
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <OceanButton
                            size="sm"
                            variant="primary"
                            disabled={!canManageRole}
                            onClick={() => {
                              setTplModalId(tpl.id);
                              setTplNewName(`${tpl.name} — اجرای جدید`);
                              setTplNewCode(`CMP-TPL-${Math.floor(100 + Math.random() * 899)}`);
                            }}
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" />
                            <span>ساخت کمپین از این قالب</span>
                          </OceanButton>
                          <OceanButton
                            size="sm"
                            variant="ghost"
                            disabled={!canManageRole}
                            onClick={() => archiveCampaignTemplate(tpl.id)}
                          >
                            بایگانی قالب
                          </OceanButton>
                        </div>
                      </div>
                    ))
                )}
              </div>

              {/* Campaign Audit History */}
              <div className="space-y-3">
                <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                  <History className="w-4 h-4 text-[var(--ocean-primary)]" />
                  <span>تاریخچه ممیزی و رویدادهای کمپین</span>
                </h3>
                {selectedHistory.length === 0 ? (
                  <OceanEmptyState
                    title="تاریخچه‌ای ثبت نشده است"
                    description="هر تغییر وضعیت، اتصال منبع، فعالیت و گزارش نهایی در این فهرست ثبت می‌شود."
                  />
                ) : (
                  <div className="rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] divide-y divide-[var(--ocean-border-subtle)]">
                    {selectedHistory.map((h) => (
                      <div key={h.id} className="p-3.5 space-y-1 text-[12.5px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[var(--ocean-ink)]">{h.action}</span>
                          <span dir="ltr" className="text-[11px] text-[var(--ocean-ink-muted)]">
                            {h.timestamp}
                          </span>
                        </div>
                        <p className="text-[var(--ocean-ink-secondary)]">{h.summary}</p>
                        <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                          توسط {h.actorName} · هدف: {h.target}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </OceanPanel>
      )}

      {/* ==================== DIALOG 1: CREATE CAMPAIGN ==================== */}
      <OceanDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ایجاد کمپین جدید"
        description="کمپین جدید در همین فضای کاری با کد یکتا و وضعیت پیش‌نویس ایجاد می‌شود."
        footer={
          <div className="flex items-center justify-end gap-2">
            <OceanButton variant="secondary" onClick={() => setCreateOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleCreateCampaign}>
              ایجاد کمپین
            </OceanButton>
          </div>
        }
      >
        <div className="space-y-3">
          <OceanField label="نام کمپین" required>
            <OceanInput
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="مثلاً کمپین معرفی رویداد بهار ۱۴۰۵"
            />
          </OceanField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OceanField label="کد یکتا در فضای کاری" required>
              <OceanInput dir="ltr" value={newCode} onChange={(e) => setNewCode(e.target.value)} />
            </OceanField>
            <OceanField label="نوع کمپین">
              <OceanSelect
                value={newType}
                onChange={(e) => setNewType(e.target.value as CampaignType)}
                options={(Object.keys(CAMPAIGN_TYPE_LABELS) as CampaignType[]).map((t) => ({
                  value: t,
                  label: CAMPAIGN_TYPE_LABELS[t],
                }))}
              />
            </OceanField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <OceanField label="تاریخ شروع">
              <OceanInput type="date" dir="ltr" value={newStartAt} onChange={(e) => setNewStartAt(e.target.value)} />
            </OceanField>
            <OceanField label="تاریخ پایان">
              <OceanInput type="date" dir="ltr" value={newEndAt} onChange={(e) => setNewEndAt(e.target.value)} />
            </OceanField>
            <OceanField label="اولویت">
              <OceanSelect
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as CampaignPriority)}
                options={(Object.keys(PRIORITY_LABELS) as CampaignPriority[]).map((p) => ({
                  value: p,
                  label: PRIORITY_LABELS[p],
                }))}
              />
            </OceanField>
          </div>
          <OceanField label="بودجه برنامه‌ریزی (تومان صحیح)">
            <OceanInput type="number" dir="ltr" value={newBudget} onChange={(e) => setNewBudget(e.target.value)} />
          </OceanField>
          <OceanField label="هدف اصلی (Objective)">
            <OceanInput
              value={newObjective}
              onChange={(e) => setNewObjective(e.target.value)}
              placeholder="مثلاً افزایش ثبت‌نام‌های تأییدشده و دریافت بازخورد پس از رویداد"
            />
          </OceanField>
          <OceanField label="توضیحات">
            <OceanTextarea rows={2} value={newDescription} onChange={(e) => setNewDescription(e.target.value)} />
          </OceanField>
        </div>
      </OceanDialog>

      {/* ==================== DIALOG 2: COMPLETE / CANCEL CAMPAIGN SNAPSHOT ==================== */}
      <OceanDialog
        open={closeModalStatus !== null}
        onClose={() => setCloseModalStatus(null)}
        title={closeModalStatus === 'completed' ? 'تکمیل کمپین و ثبت اسنپ‌شات نهایی' : 'لغو کمپین'}
        description="با تأیید این عملیات، اسنپ‌شات غیرقابل‌تغییر شاخص‌ها و بودجه ثبت می‌شود و هیچ تغییری در رویدادها، مسابقات، فرم‌ها یا نظرسنجی‌های متصل ایجاد نخواهد شد."
        footer={
          <div className="flex items-center justify-end gap-2">
            <OceanButton variant="secondary" onClick={() => setCloseModalStatus(null)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant={closeModalStatus === 'cancelled' ? 'danger' : 'primary'}
              onClick={() => {
                if (!selectedCampaign || !closeModalStatus) return;
                const res = transitionCampaignStatus(selectedCampaign.id, closeModalStatus, closeNotes);
                if (res.ok) setCloseModalStatus(null);
              }}
            >
              {closeModalStatus === 'completed' ? 'ثبت تکمیل و اسنپ‌شات' : 'تأیید لغو کمپین'}
            </OceanButton>
          </div>
        }
      >
        <OceanField label="یادداشت اختتام / درس‌آموخته‌ها">
          <OceanTextarea
            rows={3}
            value={closeNotes}
            onChange={(e) => setCloseNotes(e.target.value)}
            placeholder="خلاصه نتایج کمپین و نکات مهم برای گزارش نهایی..."
          />
        </OceanField>
      </OceanDialog>

      {/* ==================== DIALOG 3: INSTANTIATE FROM TEMPLATE ==================== */}
      <OceanDialog
        open={tplModalId !== null}
        onClose={() => setTplModalId(null)}
        title="ایجاد کمپین جدید از قالب"
        description="اهداف، فعالیت‌ها و وابستگی‌های قالب با شناسه‌های کاملاً جدید ساخته می‌شوند (شرکت‌کنندگان و داده‌های قبلی کپی نمی‌شوند)."
        footer={
          <div className="flex items-center justify-end gap-2">
            <OceanButton variant="secondary" onClick={() => setTplModalId(null)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleInstantiateTemplate}>
              ایجاد کمپین از قالب
            </OceanButton>
          </div>
        }
      >
        <div className="space-y-3">
          <OceanField label="نام کمپین جدید" required>
            <OceanInput value={tplNewName} onChange={(e) => setTplNewName(e.target.value)} />
          </OceanField>
          <OceanField label="کد یکتا" required>
            <OceanInput dir="ltr" value={tplNewCode} onChange={(e) => setTplNewCode(e.target.value)} />
          </OceanField>
          <div className="grid grid-cols-2 gap-3">
            <OceanField label="تاریخ شروع">
              <OceanInput type="date" dir="ltr" value={tplStartAt} onChange={(e) => setTplStartAt(e.target.value)} />
            </OceanField>
            <OceanField label="تاریخ پایان">
              <OceanInput type="date" dir="ltr" value={tplEndAt} onChange={(e) => setTplEndAt(e.target.value)} />
            </OceanField>
          </div>
          <OceanField label="بودجه برنامه‌ریزی (تومان)">
            <OceanInput type="number" dir="ltr" value={tplBudget} onChange={(e) => setTplBudget(e.target.value)} />
          </OceanField>
        </div>
      </OceanDialog>

      {/* ==================== DIALOG 4: SAVE AS TEMPLATE ==================== */}
      <OceanDialog
        open={saveTplOpen}
        onClose={() => setSaveTplOpen(false)}
        title="ذخیره کمپین به عنوان قالب قابل تکرار"
        description="ساختار اهداف، فعالیت‌ها و زنجیره وابستگی‌ها ذخیره می‌شود (بدون کپی مخاطبان، ثبت‌نام‌ها یا ماژول‌های متصل)."
        footer={
          <div className="flex items-center justify-end gap-2">
            <OceanButton variant="secondary" onClick={() => setSaveTplOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              onClick={() => {
                if (!selectedCampaign) return;
                const res = createTemplateFromCampaign(selectedCampaign.id, saveTplName);
                if (res.ok) setSaveTplOpen(false);
                else pushToast({ tone: 'warning', title: res.message });
              }}
            >
              ذخیره قالب
            </OceanButton>
          </div>
        }
      >
        <OceanField label="نام قالب" required>
          <OceanInput value={saveTplName} onChange={(e) => setSaveTplName(e.target.value)} />
        </OceanField>
      </OceanDialog>
    </PageSurface>
  );
};
