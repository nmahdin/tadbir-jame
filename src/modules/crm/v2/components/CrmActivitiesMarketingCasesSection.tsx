import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Filter,
  LifeBuoy,
  Link2,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  StickyNote,
  Users,
  XCircle,
} from 'lucide-react';
import { formatToman, toPersianDigits } from '../../../../core/logic/platformRules';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanSelect,
  OceanStatusBadge,
  OceanWidget,
} from '../../../../shared/ocean-ui/OceanPrimitives';
import { OceanDataTable, type OceanColumn } from '../../../../shared/ocean-ui/OceanDataTable';
import {
  OceanActiveFilterChips,
  OceanCompactList,
  OceanDataStateShell,
  OceanPaginationFooter,
  OceanProgressiveFilters,
  OceanTimelineList,
  OceanViewSwitcher,
} from '../../../../shared/ocean-ui/OceanPresentationPrimitives';
import {
  DEFAULT_PAGE_SIZE,
  matchesNormalizedQuery,
  paginateRows,
  type ActiveFilterChip,
} from '../../../../shared/ocean-ui/tableEngine';
import { Checkbox } from '../../../../components/ui/Checkbox';
import { ToggleSwitch } from '../../../../components/ui/ToggleSwitch';
import { isActivityOverdue } from '../../rules';
import type {
  CRMActivity,
  CRMActivityType,
  CRMCommunicationMode,
  CRMDuplicateHandlingPolicy,
  CRMEntityType,
  CRMInteractionType,
  CRMSegmentRuleField,
} from '../../types';
import {
  SERVICE_CASE_STATUS_META,
  SERVICE_CASE_TYPE_LABELS,
  type CRMServiceCase,
  type CRMServiceCasePriority,
  type CRMServiceCaseStatus,
  type CRMServiceCaseType,
} from '../types';
import type { UseCrmV2Return } from '../useCrmV2';
import {
  CrmAttachmentsPanel,
  CrmOmnichannelSoftphonePanel,
  CrmRemindersPanel,
  CrmTemplatedMessageComposer,
} from './CrmOmnichannelAndAttachmentsPanels';
import {
  CrmBulkDispatchPanel,
  CrmCustomerJourneyPanel,
  CrmLandingPagesPanel,
} from './CrmMarketingExtendedPanels';
import {
  CrmCaseSlaKbAndCsatBox,
  CrmKnowledgeBasePanel,
  CrmSlaPoliciesPanel,
} from './CrmServiceSlaKbPanels';

const ACTIVITY_TYPE_LABELS: Record<CRMActivityType, string> = {
  call: 'تماس تلفنی',
  email: 'ایمیل',
  meeting: 'جلسه',
  follow_up: 'پیگیری',
  demo: 'دمو محصول',
  proposal: 'پروپوزال',
  message: 'پیام',
  manual_interaction: 'تعامل دستی',
  other: 'سایر',
};

const COMM_MODE_META: Record<
  CRMCommunicationMode,
  { label: string; tone: 'info' | 'warning' | 'success' | 'neutral' }
> = {
  recorded_manual: { label: 'ثبت دستی', tone: 'success' },
  planned: { label: 'برنامه‌ریزی‌شده', tone: 'info' },
  simulated: { label: 'شبیه‌سازی‌شده', tone: 'warning' },
  verified_imported: { label: 'رویداد تأییدشده منبع', tone: 'neutral' },
};

const INTERACTION_TYPE_LABELS: Record<CRMInteractionType, string> = {
  manual_call_log: 'گزارش تماس دستی',
  meeting_summary: 'خلاصه جلسه',
  email_record: 'رکورد ایمیل',
  conversation_note: 'یادداشت گفتگو',
  campaign_interaction: 'تعامل کمپین',
  form_submission: 'ثبت فرم',
  event_participation: 'مشارکت رویداد',
  survey_participation: 'نظرسنجی باهویت',
  opportunity_status_change: 'تغییر وضعیت فرصت',
};

const CASE_PRIORITY_META: Record<
  CRMServiceCasePriority,
  { label: string; tone: 'neutral' | 'info' | 'warning' | 'danger' }
> = {
  low: { label: 'کم', tone: 'neutral' },
  medium: { label: 'متوسط', tone: 'info' },
  high: { label: 'زیاد', tone: 'warning' },
  urgent: { label: 'فوری', tone: 'danger' },
};

/* =================================================================================
 * GROUP E — CUSTOMER ACTIVITIES, FOLLOW-UPS, COMMUNICATION LOG & NOTES
 * ================================================================================= */

export const CrmActivitiesSection: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm, today } = v2;
  const [subTab, setSubTab] = useState<string>('all');
  const [showCreateAct, setShowCreateAct] = useState(false);

  // Create Activity state
  const [aType, setAType] = useState<CRMActivityType>('follow_up');
  const [aTitle, setATitle] = useState('');
  const [aDate, setADate] = useState(today);
  const [aContactId, setAContactId] = useState('');
  const [aCompanyId, setACompanyId] = useState('');
  const [aLeadId, setALeadId] = useState('');
  const [aOppId, setAOppId] = useState('');
  const [aOwnerId, setAOwnerId] = useState(crm.eligibleUsers[0]?.userId ?? '');
  const [aTaskRef, setATaskRef] = useState('');
  const [aDesc, setADesc] = useState('');

  // Inline action states per selected activity
  const [activeActId, setActiveActId] = useState<string>(crm.wsCrmActivities[0]?.id ?? '');
  const [outcomeText, setOutcomeText] = useState('');
  const [reschedDate, setReschedDate] = useState('2026-12-05');
  const [followUpTitle, setFollowUpTitle] = useState('');
  const [followUpDate, setFollowUpDate] = useState('2026-12-08');
  const [blockReason, setBlockReason] = useState('');

  // Communication Log & Notes states
  const [intContactId, setIntContactId] = useState(crm.wsActiveContacts[0]?.id ?? '');
  const [intType, setIntType] = useState<CRMInteractionType>('manual_call_log');
  const [intMode, setIntMode] = useState<CRMCommunicationMode>('recorded_manual');
  const [intSummary, setIntSummary] = useState('');
  const [noteEntityType, setNoteEntityType] = useState<CRMEntityType>('contact');
  const [noteEntityId, setNoteEntityId] = useState(crm.wsActiveContacts[0]?.id ?? '');
  const [noteContent, setNoteContent] = useState('');

  const [actSearch, setActSearch] = useState('');
  const [actTypeFilter, setActTypeFilter] = useState<string>('all');
  const [actOwnerFilter, setActOwnerFilter] = useState<string>('all');
  const [actViewMode, setActViewMode] = useState<'list' | 'table'>('list');
  const [actPage, setActPage] = useState(1);
  const [actPageSize, setActPageSize] = useState(DEFAULT_PAGE_SIZE);

  const tabFilteredActivities = useMemo(() => {
    return crm.wsCrmActivities.filter((a) => {
      const ext = v2.activityExtensions.find((e) => e.activityId === a.id);
      if (subTab === 'all') return true;
      if (subTab === 'today') return a.status !== 'completed' && a.status !== 'cancelled' && a.scheduledAt?.slice(0, 10) === today;
      if (subTab === 'overdue') return isActivityOverdue(a, today);
      if (subTab === 'blocked') return Boolean(ext?.isBlocked);
      if (subTab === 'completed') return a.status === 'completed';
      return true;
    });
  }, [crm.wsCrmActivities, v2.activityExtensions, subTab, today]);

  const filteredActivities = useMemo(() => {
    return tabFilteredActivities.filter((a) => {
      if (actTypeFilter !== 'all' && a.activityType !== actTypeFilter) return false;
      if (actOwnerFilter !== 'all' && (a.assignedUserId ?? '') !== actOwnerFilter) return false;
      if (
        actSearch.trim() &&
        !matchesNormalizedQuery(
          [a.title, a.assignedUserName, ACTIVITY_TYPE_LABELS[a.activityType], a.outcome],
          actSearch
        )
      ) {
        return false;
      }
      return true;
    });
  }, [tabFilteredActivities, actTypeFilter, actOwnerFilter, actSearch]);

  const actFilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (actSearch.trim()) {
      chips.push({
        id: 'act-search',
        label: 'جستجو',
        valueLabel: actSearch.trim(),
        onRemove: () => setActSearch(''),
      });
    }
    if (actTypeFilter !== 'all') {
      chips.push({
        id: 'act-type',
        label: 'نوع',
        valueLabel: ACTIVITY_TYPE_LABELS[actTypeFilter as CRMActivityType] ?? actTypeFilter,
        onRemove: () => setActTypeFilter('all'),
      });
    }
    if (actOwnerFilter !== 'all') {
      const ownerLabel =
        crm.eligibleUsers.find((u) => u.userId === actOwnerFilter)?.fullName ?? actOwnerFilter;
      chips.push({
        id: 'act-owner',
        label: 'مسئول',
        valueLabel: ownerLabel,
        onRemove: () => setActOwnerFilter('all'),
      });
    }
    return chips;
  }, [actSearch, actTypeFilter, actOwnerFilter, crm.eligibleUsers]);

  const paginatedActivities = useMemo(
    () => paginateRows({ rows: filteredActivities, page: actPage, pageSize: actPageSize }),
    [filteredActivities, actPage, actPageSize]
  );

  const activeAct = useMemo(
    () => crm.wsCrmActivities.find((a) => a.id === activeActId) ?? filteredActivities[0] ?? null,
    [crm.wsCrmActivities, filteredActivities, activeActId]
  );
  const activeActExt = useMemo(
    () => (activeAct ? v2.activityExtensions.find((e) => e.activityId === activeAct.id) ?? null : null),
    [activeAct, v2.activityExtensions]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <OceanSegmentedTabs
          wrap
          activeId={subTab}
          onChange={setSubTab}
          tabs={[
            { id: 'all', label: 'همه فعالیت‌ها', count: crm.wsCrmActivities.length },
            { id: 'today', label: 'پیگیری امروز', count: v2.myWorkSummary.todayFollowUps.length },
            { id: 'overdue', label: 'معوق', count: v2.myWorkSummary.overdueActivities.length },
            { id: 'blocked', label: 'مسدود (Blocked)' },
            { id: 'completed', label: 'تکمیل‌شده' },
            { id: 'reminders', label: 'یادآورها', count: v2.ext.pendingRemindersCount },
            { id: 'omnichannel', label: 'مرکز تماس و پیام‌رسان‌ها', count: v2.ext.messengerThreads.length },
            { id: 'comm_log', label: 'گزارش ارتباطات', count: crm.wsInteractions.length },
            { id: 'notes', label: 'یادداشت‌های داخلی', count: crm.wsNotes.length },
          ]}
        />
        <OceanButton
          size="sm"
          variant="primary"
          disabled={!v2.hasPermission('manage_activities')}
          onClick={() => setShowCreateAct((s) => !s)}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showCreateAct ? 'بستن فرم فعالیت' : 'برنامه‌ریزی فعالیت جدید'}</span>
        </OceanButton>
      </div>

      {/* Create Activity Form */}
      {showCreateAct && (
        <OceanPanel className="p-4 space-y-3 !border-[var(--tadbir-primary-border)] !bg-[var(--tadbir-info-bg)]">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">برنامه‌ریزی فعالیت / پیگیری جدید مشتری</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <OceanField label="نوع فعالیت">
              <OceanSelect
                value={aType}
                onValueChange={(v) => setAType(v as CRMActivityType)}
                options={(Object.keys(ACTIVITY_TYPE_LABELS) as CRMActivityType[]).map((k) => ({
                  value: k,
                  label: ACTIVITY_TYPE_LABELS[k],
                }))}
              />
            </OceanField>
            <OceanField label="عنوان فعالیت" required>
              <OceanInput value={aTitle} onChange={(e) => setATitle(e.target.value)} placeholder="مثلاً تماس پیگیری پیش‌فاکتور" />
            </OceanField>
            <OceanField label="تاریخ سررسید / زمان‌بندی">
              <OceanInput type="date" value={aDate} onChange={(e) => setADate(e.target.value)} dir="ltr" />
            </OceanField>
            <OceanField label="مخاطب مرتبط">
              <OceanSelect
                value={aContactId}
                onValueChange={setAContactId}
                options={[
                  { value: '', label: 'انتخاب مخاطب...' },
                  ...crm.wsActiveContacts.map((c) => ({ value: c.id, label: c.displayName })),
                ]}
              />
            </OceanField>
            <OceanField label="شرکت مرتبط">
              <OceanSelect
                value={aCompanyId}
                onValueChange={setACompanyId}
                options={[
                  { value: '', label: 'انتخاب شرکت...' },
                  ...crm.wsActiveCompanies.map((co) => ({ value: co.id, label: co.name })),
                ]}
              />
            </OceanField>
            <OceanField label="فرصت یا سرنخ مرتبط">
              <OceanSelect
                value={aOppId}
                onValueChange={setAOppId}
                options={[
                  { value: '', label: 'بدون اتصال به فرصت' },
                  ...crm.wsOpportunities.map((o) => ({ value: o.id, label: o.title })),
                ]}
              />
            </OceanField>
            <OceanField label="مسئول انجام">
              <OceanSelect
                value={aOwnerId}
                onValueChange={setAOwnerId}
                options={crm.eligibleUsers.map((u) => ({ value: u.userId, label: u.fullName }))}
              />
            </OceanField>
            <OceanField label="ارجاع به تسک عملیاتی (اختیاری)">
              <OceanInput value={aTaskRef} onChange={(e) => setATaskRef(e.target.value)} placeholder="مثلاً TASK-204" dir="ltr" />
            </OceanField>
            <OceanField label="شرح و هدف فعالیت">
              <OceanInput value={aDesc} onChange={(e) => setADesc(e.target.value)} placeholder="توضیحات تکمیلی..." />
            </OceanField>
          </div>
          <div className="flex justify-end gap-2">
            <OceanButton size="sm" variant="secondary" onClick={() => setShowCreateAct(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              size="sm"
              variant="primary"
              onClick={() => {
                const r = crm.createActivity({
                  activityType: aType,
                  title: aTitle,
                  description: aDesc,
                  contactId: aContactId || null,
                  companyId: aCompanyId || null,
                  leadId: aLeadId || null,
                  opportunityId: aOppId || null,
                  assignedUserId: aOwnerId || null,
                  linkedTaskRef: aTaskRef || null,
                  scheduledAt: aDate || today,
                });
                if (r.ok && r.id) {
                  setActiveActId(r.id);
                  setATitle('');
                  setADesc('');
                  setATaskRef('');
                  setALeadId('');
                  setShowCreateAct(false);
                }
              }}
            >
              ثبت فعالیت
            </OceanButton>
          </div>
        </OceanPanel>
      )}

      {subTab === 'reminders' && <CrmRemindersPanel v2={v2} />}

      {subTab === 'omnichannel' && <CrmOmnichannelSoftphonePanel v2={v2} />}

      {/* Communication Log Sub-tab */}
      {subTab === 'comm_log' && (
        <div className="space-y-4">
          <CrmTemplatedMessageComposer v2={v2} />
          <OceanPanel className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                <span>ثبت دستی گزارش ارتباط (Communication Log)</span>
              </h3>
              <span className="text-[11px] text-[var(--ocean-ink-muted)]">
                تمایز صریح بین «ثبت دستی»، «برنامه‌ریزی‌شده»، «شبیه‌سازی‌شده» و «رویداد تأییدشده منبع» — هیچ ایمیل/تماس واقعی ارسال نمی‌شود.
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
              <OceanSelect
                value={intContactId}
                onValueChange={setIntContactId}
                options={[
                  { value: '', label: 'انتخاب مخاطب...' },
                  ...crm.wsActiveContacts.map((c) => ({ value: c.id, label: c.displayName })),
                ]}
              />
              <OceanSelect
                value={intType}
                onValueChange={(v) => setIntType(v as CRMInteractionType)}
                options={(Object.keys(INTERACTION_TYPE_LABELS) as CRMInteractionType[]).map((k) => ({
                  value: k,
                  label: INTERACTION_TYPE_LABELS[k],
                }))}
              />
              <OceanSelect
                value={intMode}
                onValueChange={(v) => setIntMode(v as CRMCommunicationMode)}
                options={(Object.keys(COMM_MODE_META) as CRMCommunicationMode[]).map((k) => ({
                  value: k,
                  label: COMM_MODE_META[k].label,
                }))}
              />
              <OceanButton
                size="sm"
                variant="primary"
                disabled={!intSummary.trim()}
                onClick={() => {
                  const r = crm.logInteraction({
                    contactId: intContactId || null,
                    interactionType: intType,
                    communicationMode: intMode,
                    summary: intSummary,
                  });
                  if (r.ok) setIntSummary('');
                }}
              >
                <Send className="w-3.5 h-3.5" />
                <span>ثبت در تاریخچه</span>
              </OceanButton>
            </div>
            <OceanInput
              value={intSummary}
              onChange={(e) => setIntSummary(e.target.value)}
              placeholder="خلاصه مکالمه تلفنی، جلسه یا مکاتبه ثبت‌شده..."
            />
          </OceanPanel>

            <div className="space-y-2">
              {crm.wsInteractions.length === 0 ? (
                <OceanPanel className="p-6 text-center text-[12.5px] text-[var(--tadbir-text-muted)]">
                  هنوز گزارش ارتباطی در این فضای کاری ثبت نشده است.
                </OceanPanel>
              ) : (
                <OceanTimelineList
                  items={crm.wsInteractions.map((item) => ({
                    id: item.id,
                    title: INTERACTION_TYPE_LABELS[item.interactionType],
                    body: item.summary,
                    actor: item.recordedByName,
                    timestamp: item.occurredAt,
                    status: {
                      tone: COMM_MODE_META[item.communicationMode].tone,
                      label: COMM_MODE_META[item.communicationMode].label,
                    },
                  }))}
                />
              )}
            </div>
        </div>
      )}

      {/* Notes Sub-tab */}
      {subTab === 'notes' && (
        <div className="space-y-4">
          <OceanPanel className="p-4 space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
              <StickyNote className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              <span>ثبت یادداشت داخلی CRM</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <OceanSelect
                value={noteEntityType}
                onValueChange={(v) => setNoteEntityType(v as CRMEntityType)}
                options={[
                  { value: 'contact', label: 'مخاطب' },
                  { value: 'company', label: 'شرکت' },
                  { value: 'lead', label: 'سرنخ' },
                  { value: 'opportunity', label: 'فرصت فروش' },
                ]}
              />
              <OceanSelect
                value={noteEntityId}
                onValueChange={setNoteEntityId}
                options={
                  noteEntityType === 'contact'
                    ? crm.wsActiveContacts.map((c) => ({ value: c.id, label: c.displayName }))
                    : noteEntityType === 'company'
                      ? crm.wsActiveCompanies.map((c) => ({ value: c.id, label: c.name }))
                      : noteEntityType === 'lead'
                        ? crm.wsLeads.map((l) => ({ value: l.id, label: l.title }))
                        : crm.wsOpportunities.map((o) => ({ value: o.id, label: o.title }))
                }
              />
              <OceanButton
                size="sm"
                variant="primary"
                disabled={!noteContent.trim() || !noteEntityId}
                onClick={() => {
                  const r = crm.addNote(noteEntityType, noteEntityId, noteContent);
                  if (r.ok) setNoteContent('');
                }}
              >
                ثبت یادداشت
              </OceanButton>
            </div>
            <OceanInput
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="متن یادداشت داخلی برای تیم فروش و پشتیبانی..."
            />
          </OceanPanel>

          <div className="space-y-2">
            {crm.wsNotes.map((n) => (
              <OceanPanel key={n.id} className="p-3.5 flex items-start justify-between gap-3 text-[12px]">
                <div className="space-y-1">
                  <p className="text-[var(--ocean-ink)]">{n.content}</p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                    موجودیت: {n.entityType} ({n.entityId}) · نویسنده: {n.authorName} · {n.createdAt}
                  </p>
                </div>
                <OceanButton size="sm" variant="secondary" onClick={() => crm.archiveNote(n.id)}>
                  بایگانی
                </OceanButton>
              </OceanPanel>
            ))}
          </div>

          <CrmAttachmentsPanel v2={v2} />
        </div>
      )}

      {/* Activities Queue + Workbench */}
      {subTab !== 'comm_log' && subTab !== 'notes' && subTab !== 'reminders' && subTab !== 'omnichannel' && (
        <div className="space-y-3.5">
          {/* Toolbar: Search, Progressive Filters, View Switcher */}
          <div className="ocean-panel p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                <div className="flex-1 min-w-[200px] max-w-sm">
                  <OceanInput
                    controlSize="sm"
                    clearable
                    value={actSearch}
                    onChange={(e) => {
                      setActSearch(e.target.value);
                      setActPage(1);
                    }}
                    placeholder="جستجو در عنوان فعالیت، مسئول یا نتیجه..."
                    aria-label="جستجو در فعالیت‌ها"
                  />
                </div>
                <OceanProgressiveFilters
                  activeCount={actFilterChips.filter((c) => c.id !== 'act-search').length}
                  onResetFilters={() => {
                    setActSearch('');
                    setActTypeFilter('all');
                    setActOwnerFilter('all');
                    setActPage(1);
                  }}
                >
                  <OceanSelect
                    size="sm"
                    fullWidth={false}
                    aria-label="فیلتر نوع فعالیت"
                    value={actTypeFilter}
                    onValueChange={(v) => {
                      setActTypeFilter(v);
                      setActPage(1);
                    }}
                    options={[
                      { value: 'all', label: 'همه انواع فعالیت' },
                      ...(Object.keys(ACTIVITY_TYPE_LABELS) as CRMActivityType[]).map((k) => ({
                        value: k,
                        label: ACTIVITY_TYPE_LABELS[k],
                      })),
                    ]}
                  />
                  <OceanSelect
                    size="sm"
                    fullWidth={false}
                    aria-label="فیلتر مسئول فعالیت"
                    value={actOwnerFilter}
                    onValueChange={(v) => {
                      setActOwnerFilter(v);
                      setActPage(1);
                    }}
                    options={[
                      { value: 'all', label: 'همه مسئولان' },
                      ...crm.eligibleUsers.map((u) => ({ value: u.userId, label: u.fullName })),
                    ]}
                  />
                </OceanProgressiveFilters>
              </div>
              <OceanViewSwitcher
                modes={['list', 'table']}
                value={actViewMode}
                onChange={(m) => setActViewMode(m === 'table' ? 'table' : 'list')}
                ariaLabel="نحوه نمایش فعالیت‌ها"
              />
            </div>

            <OceanActiveFilterChips
              chips={actFilterChips}
              onResetAll={
                actFilterChips.length > 0
                  ? () => {
                      setActSearch('');
                      setActTypeFilter('all');
                      setActOwnerFilter('all');
                      setActPage(1);
                    }
                  : undefined
              }
            />
          </div>

          {actViewMode === 'table' ? (
            <OceanDataTable<CRMActivity>
              tableId="crm2-activities-table"
              rows={filteredActivities}
              totalUnfilteredCount={tabFilteredActivities.length}
              columns={[
                {
                  id: 'title',
                  label: 'عنوان فعالیت',
                  mandatory: true,
                  sortable: true,
                  sortValue: (a) => a.title,
                  render: (a) => (
                    <div className="space-y-0.5">
                      <span className="font-semibold text-[var(--tadbir-text-primary)]">{a.title}</span>
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                        {ACTIVITY_TYPE_LABELS[a.activityType]} · مسئول: {a.assignedUserName ?? 'تخصیص‌نیافته'}
                      </p>
                    </div>
                  ),
                },
                {
                  id: 'status',
                  label: 'وضعیت',
                  groupValue: (a) =>
                    a.status === 'completed'
                      ? 'تکمیل‌شده'
                      : a.status === 'cancelled'
                        ? 'لغوشده'
                        : isActivityOverdue(a, today)
                          ? 'معوق'
                          : 'در جریان',
                  render: (a) => {
                    const overdue = isActivityOverdue(a, today);
                    const ext = v2.activityExtensions.find((e) => e.activityId === a.id);
                    if (a.status === 'completed') return <OceanStatusBadge tone="success" label="تکمیل‌شده" />;
                    if (a.status === 'cancelled') return <OceanStatusBadge tone="neutral" label="لغوشده" />;
                    if (overdue) return <OceanStatusBadge tone="danger" label="معوق" />;
                    if (ext?.isBlocked) return <OceanStatusBadge tone="warning" label="مسدود" />;
                    return <OceanStatusBadge tone="info" label="باز" />;
                  },
                },
                {
                  id: 'due',
                  label: 'سررسید',
                  sortable: true,
                  sortValue: (a) => a.scheduledAt ?? null,
                  render: (a) => (
                    <span className="tabular-nums text-[12px] text-[var(--tadbir-text-secondary)]">
                      {a.scheduledAt ?? 'بدون تاریخ'}
                    </span>
                  ),
                },
                {
                  id: 'actions',
                  label: 'اقدامات',
                  align: 'left',
                  render: (a) => (
                    <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <OceanButton
                        size="sm"
                        variant={a.status !== 'completed' ? 'primary' : 'secondary'}
                        disabled={!v2.hasPermission('manage_activities') || a.status === 'completed'}
                        onClick={() => crm.completeActivity(a.id, 'completed', 'تکمیل سریع')}
                      >
                        تکمیل
                      </OceanButton>
                      <OceanButton
                        size="sm"
                        variant="secondary"
                        onClick={() => setActiveActId(a.id)}
                      >
                        جزئیات
                      </OceanButton>
                    </div>
                  ),
                },
              ]}
              onRowClick={(a) => setActiveActId(a.id)}
              emptyTitle="فعالیتی در این فیلتر یافت نشد"
              emptyDescription="فیلترها را تغییر دهید یا فعالیت جدید برنامه‌ریزی کنید."
            />
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              <div className="xl:col-span-7 space-y-3">
                <OceanDataStateShell
                  state={
                    filteredActivities.length === 0
                      ? tabFilteredActivities.length === 0 && actFilterChips.length === 0
                        ? 'empty_catalog'
                        : 'empty_filtered'
                      : 'ready'
                  }
                  emptyCatalogTitle="فعالیتی در این دسته ثبت نشده است"
                  emptyCatalogDescription="برای شروع پیگیری مشتریان، یک فعالیت جدید برنامه‌ریزی کنید."
                  onResetFilters={() => {
                    setActSearch('');
                    setActTypeFilter('all');
                    setActOwnerFilter('all');
                    setActPage(1);
                  }}
                >
                  <OceanCompactList
                    ariaLabel="صف فعالیت‌های CRM"
                    items={paginatedActivities.items.map((act) => {
                      const overdue = isActivityOverdue(act, today);
                      const ext = v2.activityExtensions.find((e) => e.activityId === act.id);
                      const canManage = v2.hasPermission('manage_activities');
                      const status =
                        act.status === 'completed'
                          ? { tone: 'success' as const, label: 'تکمیل‌شده' }
                          : act.status === 'cancelled'
                            ? { tone: 'neutral' as const, label: 'لغوشده' }
                            : overdue
                              ? { tone: 'danger' as const, label: 'معوق' }
                              : ext?.isBlocked
                                ? { tone: 'warning' as const, label: 'مسدود (Blocked)' }
                                : { tone: 'info' as const, label: ACTIVITY_TYPE_LABELS[act.activityType] };
                      return {
                        id: act.id,
                        title: act.title,
                        subtitle: `${ACTIVITY_TYPE_LABELS[act.activityType]} · مسئول: ${act.assignedUserName ?? 'تخصیص‌نیافته'}${act.outcome ? ` · نتیجه: ${act.outcome}` : ''}`,
                        metaText: act.scheduledAt ?? 'بدون تاریخ سررسید',
                        status,
                        primaryAction:
                          act.status === 'completed' || act.status === 'cancelled'
                            ? {
                                label: activeAct?.id === act.id ? 'جزئیات باز' : 'مشاهده جزئیات',
                                variant: activeAct?.id === act.id ? 'primary' : 'secondary',
                                onClick: () => setActiveActId(act.id),
                              }
                            : {
                                label: 'تکمیل',
                                variant: 'primary',
                                disabled: !canManage,
                                onClick: () => crm.completeActivity(act.id, 'completed', 'تکمیل از صف فعالیت'),
                              },
                        overflowActions: [
                          {
                            id: 'open-workbench',
                            label: 'باز کردن پنل جزئیات و زمان‌بندی',
                            onSelect: () => setActiveActId(act.id),
                          },
                          {
                            id: 'toggle-block',
                            label: ext?.isBlocked ? 'رفع مسدودی' : 'ثبت وضعیت مسدود',
                            disabled: !canManage,
                            onSelect: () => v2.toggleActivityBlocked(act.id, !ext?.isBlocked, ext?.blockedReason || 'نیازمند بررسی'),
                          },
                          {
                            id: 'cancel-act',
                            label: 'لغو فعالیت',
                            danger: true,
                            disabled: !canManage || act.status === 'cancelled',
                            onSelect: () => v2.cancelActivity(act.id, 'لغو توسط کاربر'),
                          },
                        ],
                      };
                    })}
                  />
                  <OceanPaginationFooter
                    page={paginatedActivities.page}
                    pageSize={paginatedActivities.pageSize}
                    totalPages={paginatedActivities.totalPages}
                    totalFilteredItems={filteredActivities.length}
                    totalUnfilteredItems={tabFilteredActivities.length}
                    startIndex={paginatedActivities.startIndex}
                    endIndex={paginatedActivities.endIndex}
                    onPageChange={setActPage}
                    onPageSizeChange={(sz) => {
                      setActPageSize(sz);
                      setActPage(1);
                    }}
                  />
                </OceanDataStateShell>
              </div>

          {activeAct && (
            <OceanPanel className="xl:col-span-5 p-4 space-y-4">
              <div className="pb-2 border-b border-[var(--ocean-border-subtle)]">
                <h4 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">{activeAct.title}</h4>
                <p className="text-[11.5px] text-[var(--ocean-ink-muted)] mt-0.5">
                  نوع: {ACTIVITY_TYPE_LABELS[activeAct.activityType]} · سررسید: {activeAct.scheduledAt ?? '—'}
                </p>
                {activeAct.description && (
                  <p className="text-[12px] text-[var(--ocean-ink-secondary)] mt-2">{activeAct.description}</p>
                )}
              </div>

              {/* Complete / Cancel */}
              <div className="space-y-2">
                <p className="text-[12px] font-bold text-[var(--ocean-ink)]">ثبت نتیجه و تکمیل / لغو فعالیت</p>
                <OceanInput
                  value={outcomeText}
                  onChange={(e) => setOutcomeText(e.target.value)}
                  placeholder="نتیجه تماس/جلسه یا دلیل لغو..."
                />
                <div className="flex flex-wrap gap-2">
                  <OceanButton
                    size="sm"
                    variant="primary"
                    disabled={!v2.hasPermission('manage_activities') || activeAct.status === 'completed'}
                    onClick={() => {
                      const r = crm.completeActivity(activeAct.id, 'completed', outcomeText || 'انجام شد');
                      if (r.ok) setOutcomeText('');
                    }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>تکمیل فعالیت</span>
                  </OceanButton>
                  <OceanButton
                    size="sm"
                    variant="danger"
                    disabled={!v2.hasPermission('manage_activities') || activeAct.status === 'cancelled'}
                    onClick={() => {
                      const r = v2.cancelActivity(activeAct.id, outcomeText || 'لغوشده توسط کاربر');
                      if (r.ok) setOutcomeText('');
                    }}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>لغو فعالیت</span>
                  </OceanButton>
                </div>
              </div>

              {/* Reschedule & Toggle Blocked */}
              <div className="space-y-2 pt-2 border-t border-[var(--ocean-border-subtle)]">
                <p className="text-[12px] font-bold text-[var(--ocean-ink)]">زمان‌بندی مجدد (Reschedule) و وضعیت مسدودی</p>
                <div className="flex items-center gap-2">
                  <OceanInput type="date" value={reschedDate} onChange={(e) => setReschedDate(e.target.value)} dir="ltr" />
                  <OceanButton
                    size="sm"
                    variant="secondary"
                    onClick={() => v2.rescheduleActivity(activeAct.id, reschedDate)}
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>تغییر تاریخ</span>
                  </OceanButton>
                </div>
                <div className="flex items-center gap-2">
                  <OceanInput
                    value={blockReason}
                    onChange={(e) => setBlockReason(e.target.value)}
                    placeholder="دلیل مسدودی (در انتظار مشتری / تایید)..."
                  />
                  <OceanButton
                    size="sm"
                    variant="secondary"
                    onClick={() => v2.toggleActivityBlocked(activeAct.id, !activeActExt?.isBlocked, blockReason)}
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{activeActExt?.isBlocked ? 'رفع مسدودی' : 'ثبت مسدودی'}</span>
                  </OceanButton>
                </div>
              </div>

              {/* Generate Next Follow-Up */}
              <div className="space-y-2 pt-2 border-t border-[var(--ocean-border-subtle)]">
                <p className="text-[12px] font-bold text-[var(--ocean-ink)]">ایجاد پیگیری بعدی متصل (Generate Follow-Up)</p>
                <OceanInput
                  value={followUpTitle}
                  onChange={(e) => setFollowUpTitle(e.target.value)}
                  placeholder={`پیگیری: ${activeAct.title}`}
                />
                <div className="flex items-center gap-2">
                  <OceanInput type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} dir="ltr" />
                  <OceanButton
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const r = v2.generateFollowUpActivity(activeAct, followUpTitle, followUpDate);
                      if (r.ok) setFollowUpTitle('');
                    }}
                  >
                    ساخت پیگیری بعدی
                  </OceanButton>
                </div>
              </div>
            </OceanPanel>
          )}
        </div>
      )}
        </div>
      )}
    </div>
  );
};

/* =================================================================================
 * GROUP F — MARKETING & ACQUISITION (Reuses Forms, Campaigns, Events, Surveys)
 * ================================================================================= */

export const CrmMarketingSection: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm } = v2;
  const [subTab, setSubTab] = useState<string>('forms');

  // Form Mapping state
  const [mapFormId, setMapFormId] = useState(crm.wsForms[0]?.id ?? '');
  const [mapPolicy, setMapPolicy] = useState<CRMDuplicateHandlingPolicy>('match_update');
  const [mapCampaignId, setMapCampaignId] = useState(crm.wsCampaigns[0]?.id ?? '');
  const [mapPrefix, setMapPrefix] = useState('ورودی فرم CRM');
  const [mapCreateLead, setMapCreateLead] = useState(true);

  // Participant link state
  const [linkContactId, setLinkContactId] = useState(crm.wsActiveContacts[0]?.id ?? '');
  const [linkPartId, setLinkPartId] = useState(crm.participants[0]?.id ?? '');
  const [linkReason, setLinkReason] = useState('اتصال مجاز شرکت‌کننده رویداد به پرونده مشتری');

  // Segment Builder state
  const [segName, setSegName] = useState('');
  const [segType, setSegType] = useState<'dynamic' | 'static'>('dynamic');
  const [segField, setSegField] = useState<CRMSegmentRuleField>('tag');
  const [segVal, setSegVal] = useState('');
  const [segStaticIds, setSegStaticIds] = useState<string[]>([]);

  const selectedForm = crm.wsForms.find((f) => f.id === mapFormId) ?? crm.wsForms[0];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 px-4 py-2.5 text-[12px] text-[var(--ocean-ink-secondary)]">
        <strong>بازاستفاده یکپارچه از ماژول‌های تعاملی:</strong> این بخش مستقیماً به رکوردهای واقعی فرم‌ساز، کمپین‌ها، ثبت‌نام‌ها، رویدادها، مسابقات، چالش‌ها و نظرسنجی‌ها متصل است و هیچ موتور موازی نمی‌سازد.
      </div>

      <OceanSegmentedTabs
        wrap
        activeId={subTab}
        onChange={setSubTab}
        tabs={[
          { id: 'forms', label: 'نگاشت فرم‌ها و جذب سرنخ', count: crm.wsFormMappings.length },
          { id: 'landing_pages', label: 'لندینگ‌ها و وب‌فرم', count: v2.ext.landingPages.length },
          { id: 'campaigns', label: 'انتساب کمپین‌ها', count: crm.wsCampaigns.length },
          { id: 'bulk_dispatch', label: 'ارسال گروهی کمپین', count: v2.ext.bulkDispatches.length },
          { id: 'journeys', label: 'سفر مشتری و نرخ تبدیل', count: v2.ext.customerJourneys.length },
          { id: 'participants_surveys', label: 'شرکت‌کنندگان و نظرسنجی', count: crm.wsParticipantLinks.length },
          { id: 'segments', label: 'سگمنت‌ها', count: crm.wsSegments.length },
        ]}
      />

      {subTab === 'landing_pages' && <CrmLandingPagesPanel v2={v2} />}
      {subTab === 'bulk_dispatch' && <CrmBulkDispatchPanel v2={v2} />}
      {subTab === 'journeys' && <CrmCustomerJourneyPanel v2={v2} />}

      {/* Forms Mapping & Idempotent Capture */}
      {subTab === 'forms' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <OceanPanel className="xl:col-span-6 p-4 space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
              <ClipboardList className="w-4 h-4 text-[#2563EB]" />
              <span>پیکربندی نگاشت نسخه فرم به CRM (FormVersion Mapping)</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <OceanField label="انتخاب فرم فضای کاری">
                <OceanSelect
                  value={mapFormId}
                  onValueChange={setMapFormId}
                  options={crm.wsForms.map((f) => ({ value: f.id, label: f.title }))}
                />
              </OceanField>
              <OceanField label="سیاست برخورد با مخاطب تکراری">
                <OceanSelect
                  value={mapPolicy}
                  onValueChange={(v) => setMapPolicy(v as CRMDuplicateHandlingPolicy)}
                  options={[
                    { value: 'match_update', label: 'تطبیق و به‌روزرسانی مخاطب موجود' },
                    { value: 'create_always', label: 'ایجاد مخاطب جدید' },
                    { value: 'flag_review', label: 'ثبت با پرچم بررسی تکراری' },
                  ]}
                />
              </OceanField>
              <OceanField label="کمپین پیش‌فرض انتساب">
                <OceanSelect
                  value={mapCampaignId}
                  onValueChange={setMapCampaignId}
                  options={[
                    { value: '', label: 'بدون کمپین' },
                    ...crm.wsCampaigns.map((c) => ({ value: c.id, label: c.name })),
                  ]}
                />
              </OceanField>
              <OceanField label="پیشوند عنوان سرنخ">
                <OceanInput value={mapPrefix} onChange={(e) => setMapPrefix(e.target.value)} />
              </OceanField>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-[var(--ocean-surface-muted)] px-3 py-2">
              <span className="text-[12px]">ایجاد خودکار سرنخ فروش در کنار ثبت/به‌روزرسانی مخاطب</span>
              <ToggleSwitch checked={mapCreateLead} onChange={setMapCreateLead} ariaLabel="ایجاد سرنخ از فرم" />
            </div>
            <OceanButton
              size="sm"
              variant="primary"
              disabled={!selectedForm}
              onClick={() => {
                if (!selectedForm) return;
                crm.saveFormMapping({
                  formId: selectedForm.id,
                  formVersionId: selectedForm.currentVersionId,
                  enabled: true,
                  fullNameFieldId: selectedForm.versions[0]?.fields[0]?.id,
                  emailFieldId: selectedForm.versions[0]?.fields.find((f) => f.type === 'email')?.id,
                  phoneFieldId: selectedForm.versions[0]?.fields.find((f) => f.type === 'phone')?.id,
                  titlePrefix: mapPrefix,
                  createLead: mapCreateLead,
                  defaultCampaignId: mapCampaignId || null,
                  duplicatePolicy: mapPolicy,
                  requireConsentFieldId: null,
                  businessPurpose: 'جذب سرنخ مجاز از پاسخ فرم فضای کاری',
                });
              }}
            >
              ذخیره پیکربندی نگاشت فرم
            </OceanButton>
          </OceanPanel>

          <OceanPanel className="xl:col-span-6 p-4 space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">
              پاسخ‌های فرم آماده ورود به CRM (تکرارناپذیر / Idempotent)
            </h3>
            {crm.wsFormMappings.length === 0 ? (
              <p className="text-[12px] text-[var(--ocean-ink-muted)]">ابتدا یک نگاشت فرم ذخیره کنید.</p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {crm.wsSubmissions.slice(0, 8).map((sub) => {
                  const mapping = crm.wsFormMappings.find((m) => m.formId === sub.formId) ?? crm.wsFormMappings[0];
                  const alreadyLead = crm.wsLeads.find((l) => l.sourceFormSubmissionId === sub.id);
                  return (
                    <div
                      key={sub.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] px-3 py-2 text-[12px]"
                    >
                      <div>
                        <p className="font-semibold text-[var(--ocean-ink)]">
                          پاسخ <span className="font-mono">{sub.id}</span> · ارسال در {sub.submittedAt}
                        </p>
                        <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                          فرم: {crm.wsForms.find((f) => f.id === sub.formId)?.title ?? sub.formId}
                        </p>
                      </div>
                      {alreadyLead ? (
                        <OceanStatusBadge tone="success" label="نگاشت‌شده به سرنخ" />
                      ) : (
                        <OceanButton
                          size="sm"
                          variant="secondary"
                          disabled={!mapping}
                          onClick={() => mapping && crm.captureFormSubmission(mapping.id, sub.id)}
                        >
                          ثبت در CRM
                        </OceanButton>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </OceanPanel>
        </div>
      )}

      {/* Campaign Attribution */}
      {subTab === 'campaigns' && (
        <OceanPanel className="p-4 space-y-4">
          <h3 className="text-[14.5px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
            <Megaphone className="w-4 h-4 text-[#2563EB]" />
            <span>عملکرد جذب و انتساب کمپین‌ها (Campaign Attribution)</span>
          </h3>
          <div className="overflow-x-auto rounded-xl border border-[var(--ocean-border-subtle)]">
            <table className="w-full text-[12px] text-right">
              <thead className="bg-[var(--ocean-surface-muted)] text-[var(--ocean-ink-muted)]">
                <tr>
                  <th className="px-3 py-2 font-semibold">کمپین</th>
                  <th className="px-3 py-2 font-semibold">مخاطبان منتسب</th>
                  <th className="px-3 py-2 font-semibold">سرنخ‌ها</th>
                  <th className="px-3 py-2 font-semibold">فرصت‌ها</th>
                  <th className="px-3 py-2 font-semibold">معاملات برنده</th>
                  <th className="px-3 py-2 font-semibold">ارزش معاملات برنده</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
                {v2.comprehensiveReport.campaignAttribution.map((row) => (
                  <tr key={row.campaignId} className="bg-[var(--tadbir-glass-surface)]">
                    <td className="px-3 py-2 font-semibold text-[var(--ocean-ink)]">{row.campaignName}</td>
                    <td className="px-3 py-2 tabular-nums">{toPersianDigits(row.contactsCount)}</td>
                    <td className="px-3 py-2 tabular-nums">{toPersianDigits(row.leadsCount)}</td>
                    <td className="px-3 py-2 tabular-nums">{toPersianDigits(row.opportunitiesCount)}</td>
                    <td className="px-3 py-2 tabular-nums text-emerald-600 font-bold">{toPersianDigits(row.wonCount)}</td>
                    <td className="px-3 py-2 tabular-nums font-bold">{formatToman(row.wonValueToman)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </OceanPanel>
      )}

      {/* Participant Linking & Anonymous Survey Guard */}
      {subTab === 'participants_surveys' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <OceanPanel className="xl:col-span-6 p-4 space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
              <Link2 className="w-4 h-4 text-[#2563EB]" />
              <span>اتصال صریح شرکت‌کننده به مخاطب CRM (بدون ساخت کاربر تدبیر)</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <OceanSelect
                value={linkContactId}
                onValueChange={setLinkContactId}
                options={crm.wsActiveContacts.map((c) => ({ value: c.id, label: c.displayName }))}
              />
              <OceanSelect
                value={linkPartId}
                onValueChange={setLinkPartId}
                options={crm.participants.map((p) => ({ value: p.id, label: `${p.fullName} (${p.email})` }))}
              />
            </div>
            <div className="flex items-center gap-2">
              <OceanInput value={linkReason} onChange={(e) => setLinkReason(e.target.value)} placeholder="دلیل اتصال..." />
              <OceanButton
                size="sm"
                variant="primary"
                disabled={!linkContactId || !linkPartId}
                onClick={() => crm.linkParticipantToContact(linkContactId, linkPartId, linkReason)}
              >
                ثبت اتصال
              </OceanButton>
            </div>
            <div className="space-y-1.5 pt-2">
              {crm.wsParticipantLinks.map((lnk) => {
                const ct = crm.wsContacts.find((c) => c.id === lnk.contactId);
                const pt = crm.participants.find((p) => p.id === lnk.participantId);
                return (
                  <div
                    key={lnk.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[var(--ocean-surface-muted)] px-3 py-1.5 text-[12px]"
                  >
                    <span>
                      <strong>{pt?.fullName ?? lnk.participantId}</strong> ← <strong>{ct?.displayName ?? lnk.contactId}</strong>
                    </span>
                    <span className="text-[11px] text-[var(--ocean-ink-muted)]">{lnk.createdAt}</span>
                  </div>
                );
              })}
            </div>
          </OceanPanel>

          <OceanPanel className="xl:col-span-6 p-4 space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              <span>مرز حریم خصوصی نظرسنجی‌ها (Surveys Privacy Boundary)</span>
            </h3>
            <p className="text-[12px] text-[var(--ocean-ink-muted)]">
              پاسخ نظرسنجی‌های ناشناس (Anonymous) هرگز به پرونده یا خط زمانی مخاطبان CRM متصل نمی‌شوند.
            </p>
            <div className="space-y-2">
              {crm.wsSurveys.map((sv) => (
                <div
                  key={sv.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] px-3 py-2 text-[12px]"
                >
                  <div>
                    <p className="font-semibold text-[var(--ocean-ink)]">{sv.title}</p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                      {sv.anonymous ? 'ناشناس — کاملاً جدا از CRM' : 'باهویت — قابل مشاهده در خط زمانی شرکت‌کننده متصل'}
                    </p>
                  </div>
                  <OceanStatusBadge
                    tone={sv.anonymous ? 'warning' : 'success'}
                    label={sv.anonymous ? 'مسدود در CRM (ناشناس)' : 'مجاز (باهویت)'}
                  />
                </div>
              ))}
            </div>
          </OceanPanel>
        </div>
      )}

      {/* Segments */}
      {subTab === 'segments' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <OceanPanel className="xl:col-span-5 p-4 space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
              <Filter className="w-4 h-4 text-[#2563EB]" />
              <span>ساخت سگمنت مخاطبان (پویا یا ایستا)</span>
            </h3>
            <OceanField label="نام سگمنت">
              <OceanInput value={segName} onChange={(e) => setSegName(e.target.value)} placeholder="مثلاً مشتریان سازمانی تهران" />
            </OceanField>
            <OceanField label="نوع سگمنت">
              <OceanSelect
                value={segType}
                onValueChange={(v) => setSegType(v as 'dynamic' | 'static')}
                options={[
                  { value: 'dynamic', label: 'پویا (بر اساس قاعده فیلتر)' },
                  { value: 'static', label: 'ایستا (انتخاب دستی مخاطبان)' },
                ]}
              />
            </OceanField>
            {segType === 'dynamic' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <OceanSelect
                  value={segField}
                  onValueChange={(v) => setSegField(v as CRMSegmentRuleField)}
                  options={[
                    { value: 'tag', label: 'برچسب (Tag)' },
                    { value: 'contact_type', label: 'نوع مخاطب' },
                    { value: 'source', label: 'منبع جذب' },
                    { value: 'has_open_opportunity', label: 'دارای فرصت باز (true/false)' },
                  ]}
                />
                <OceanInput value={segVal} onChange={(e) => setSegVal(e.target.value)} placeholder="مقدار فیلتر..." />
              </div>
            ) : (
              <div className="flex flex-wrap gap-3 max-h-36 overflow-y-auto p-2 rounded-xl bg-[var(--ocean-surface-muted)]">
                {crm.wsActiveContacts.map((c) => (
                  <Checkbox
                    key={c.id}
                    size="sm"
                    label={c.displayName}
                    checked={segStaticIds.includes(c.id)}
                    onChange={(checked) =>
                      setSegStaticIds((prev) =>
                        checked ? [...prev.filter((x) => x !== c.id), c.id] : prev.filter((x) => x !== c.id)
                      )
                    }
                  />
                ))}
              </div>
            )}
            <OceanButton
              size="sm"
              variant="primary"
              disabled={!segName.trim()}
              onClick={() => {
                const r = crm.createSegment({
                  name: segName,
                  description: segType === 'dynamic' ? `سگمنت پویا بر اساس ${segField}` : 'سگمنت دستی انتخاب‌شده',
                  segmentType: segType,
                  staticContactIds: segType === 'static' ? segStaticIds : [],
                  ruleCombinator: 'and',
                  rules:
                    segType === 'dynamic' && segVal.trim()
                      ? [{ id: `r-${Date.now()}`, field: segField, operator: 'equals', value: segVal.trim() }]
                      : [],
                });
                if (r.ok) {
                  setSegName('');
                  setSegVal('');
                  setSegStaticIds([]);
                }
              }}
            >
              ذخیره سگمنت
            </OceanButton>
          </OceanPanel>

          <OceanPanel className="xl:col-span-7 p-4 space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">فهرست سگمنت‌ها و ارزیابی زنده اعضا</h3>
            <div className="space-y-2">
              {crm.wsSegments.map((seg) => {
                const matched = crm.evaluateSegment(seg);
                return (
                  <div
                    key={seg.id}
                    className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 space-y-1.5 text-[12px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--ocean-ink)]">{seg.name}</span>
                      <div className="flex items-center gap-1.5">
                        <OceanStatusBadge tone="neutral" label={seg.segmentType === 'dynamic' ? 'پویا' : 'ایستا'} />
                        <OceanStatusBadge tone="info" label={`${toPersianDigits(matched.length)} مخاطب منطبق`} />
                      </div>
                    </div>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)]">{seg.description}</p>
                    {matched.length > 0 && (
                      <p className="text-[11px] text-[var(--ocean-ink-secondary)]">
                        اعضا: {matched.slice(0, 5).map((m) => m.displayName).join('، ')}
                        {matched.length > 5 ? '...' : ''}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </OceanPanel>
        </div>
      )}
    </div>
  );
};

/* =================================================================================
 * GROUP G — CUSTOMER SERVICE CASES SUBDOMAIN (CRM Service Context ≠ Platform SUP)
 * ================================================================================= */

export const CrmServiceCasesSection: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm, ext, serviceCases, serviceCaseEvents, comprehensiveReport } = v2;
  const [serviceTab, setServiceTab] = useState<'cases' | 'sla_policies' | 'knowledge_base'>('cases');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedCaseId, setSelectedCaseId] = useState<string>(serviceCases[0]?.id ?? '');
  const [showCreateCase, setShowCreateCase] = useState(false);

  // Create Case state
  const [cSubject, setCSubject] = useState('');
  const [cType, setCType] = useState<CRMServiceCaseType>('onboarding_help');
  const [cPriority, setCPriority] = useState<CRMServiceCasePriority>('medium');
  const [cContactId, setCContactId] = useState('');
  const [cCompanyId, setCCompanyId] = useState('');
  const [cOppId, setCOppId] = useState('');
  const [cAssigneeId, setCAssigneeId] = useState(crm.eligibleUsers[0]?.userId ?? '');
  const [cDesc, setCDesc] = useState('');

  // Case Action & Note state
  const [caseNoteText, setCaseNoteText] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(true);
  const [transitionNote, setTransitionNote] = useState('');

  const filteredCases = useMemo(() => {
    return serviceCases.filter((c) => {
      if (statusFilter === 'all') return true;
      if (statusFilter === 'open') return c.status === 'new' || c.status === 'open';
      if (statusFilter === 'waiting') return c.status === 'waiting_customer' || c.status === 'waiting_internal';
      if (statusFilter === 'escalated') return c.status === 'escalated';
      if (statusFilter === 'resolved') return c.status === 'resolved';
      if (statusFilter === 'closed') return c.status === 'closed' || c.status === 'cancelled';
      return true;
    });
  }, [serviceCases, statusFilter]);

  const selectedCase = useMemo(
    () => serviceCases.find((c) => c.id === selectedCaseId) ?? filteredCases[0] ?? serviceCases[0] ?? null,
    [serviceCases, filteredCases, selectedCaseId]
  );

  const caseColumns: OceanColumn<CRMServiceCase>[] = [
    {
      id: 'num',
      label: 'شماره و موضوع پرونده',
      sortable: true,
      sortValue: (c) => c.caseNumber,
      render: (c) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-[var(--ocean-ink)] flex items-center gap-1.5 flex-wrap">
            <span className="font-mono text-[11px] text-[#2563EB]">{c.caseNumber}</span>
            <span>{c.subject}</span>
          </div>
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">
            {SERVICE_CASE_TYPE_LABELS[c.caseType]} · مسئول: {c.assignedUserName ?? 'تخصیص‌نیافته'} · بازشده: {c.openedAt}
          </p>
        </div>
      ),
    },
    {
      id: 'priority',
      label: 'اولویت',
      render: (c) => (
        <OceanStatusBadge tone={CASE_PRIORITY_META[c.priority].tone} label={CASE_PRIORITY_META[c.priority].label} />
      ),
    },
    {
      id: 'status',
      label: 'وضعیت',
      render: (c) => (
        <OceanStatusBadge tone={SERVICE_CASE_STATUS_META[c.status].tone} label={SERVICE_CASE_STATUS_META[c.status].label} />
      ),
    },
    {
      id: 'open',
      label: 'بررسی',
      align: 'left',
      render: (c) => (
        <OceanButton
          size="sm"
          variant={selectedCase?.id === c.id ? 'primary' : 'secondary'}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedCaseId(c.id);
          }}
        >
          {selectedCase?.id === c.id ? 'فعال' : 'جزئیات پرونده'}
        </OceanButton>
      ),
    },
  ];

  const scSum = comprehensiveReport.serviceCaseSummary;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 px-4 py-2.5 text-[12px] text-[var(--ocean-ink-secondary)]">
        <strong>مرز دقیق خدمات مشتری CRM:</strong> این بخش برای ثبت و پیگیری پرونده‌های خدمات و درخواست‌های مشتریان در بستر تاریخچه CRM طراحی شده است و جایگزین پشتیبانی پلتفرم تدبیر (SUP) یا هلپ‌دسک سازمانی نیست.
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <OceanSegmentedTabs
          wrap
          activeId={serviceTab}
          onChange={(id) => setServiceTab(id as typeof serviceTab)}
          tabs={[
            { id: 'cases', label: 'پرونده‌های خدمات و تیکت‌ها', count: serviceCases.length },
            { id: 'sla_policies', label: 'سیاست‌های SLA و تشدید', count: ext.slaPolicies.length },
            { id: 'knowledge_base', label: 'پایگاه دانش مشتریان', count: ext.knowledgeArticles.length },
          ]}
        />
        <OceanButton size="sm" variant="secondary" onClick={() => ext.runSlaBreachCheck()}>
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
          <span>پایش SLA و تشدید موارد نقض‌شده</span>
        </OceanButton>
      </div>

      {serviceTab === 'sla_policies' && <CrmSlaPoliciesPanel v2={v2} />}
      {serviceTab === 'knowledge_base' && <CrmKnowledgeBasePanel v2={v2} />}

      {serviceTab === 'cases' && (
        <>
      {/* Service Performance KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
        <OceanWidget className="p-3 text-center">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">کل پرونده‌ها</p>
          <p className="text-[19px] font-bold tabular-nums">{toPersianDigits(scSum.total)}</p>
        </OceanWidget>
        <OceanWidget className="p-3 text-center">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">پرونده‌های باز</p>
          <p className="text-[19px] font-bold tabular-nums text-[#2563EB]">{toPersianDigits(scSum.openCount)}</p>
        </OceanWidget>
        <OceanWidget className="p-3 text-center">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">تشدیدشده (Escalated)</p>
          <p className="text-[19px] font-bold tabular-nums text-rose-600">{toPersianDigits(scSum.escalatedCount)}</p>
        </OceanWidget>
        <OceanWidget className="p-3 text-center">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">میانگین عمر پرونده باز</p>
          <p className="text-[19px] font-bold tabular-nums">
            {scSum.averageOpenAgeDays !== null ? `${toPersianDigits(scSum.averageOpenAgeDays)} روز` : '—'}
          </p>
        </OceanWidget>
        <OceanWidget className="p-3 text-center">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">میانگین زمان حل</p>
          <p className="text-[19px] font-bold tabular-nums text-emerald-600">
            {scSum.averageResolutionDays !== null ? `${toPersianDigits(scSum.averageResolutionDays)} روز` : '—'}
          </p>
        </OceanWidget>
        <OceanWidget className="p-3 text-center">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">رضایت (CSAT / NPS)</p>
          <p className="text-[17px] font-bold tabular-nums text-amber-600">
            {ext.caseSatisfactionSummary.avgCsat !== null
              ? `${toPersianDigits(ext.caseSatisfactionSummary.avgCsat)}/۵ · NPS ${toPersianDigits(ext.caseSatisfactionSummary.npsScore ?? 0)}`
              : '—'}
          </p>
        </OceanWidget>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <OceanSegmentedTabs
          activeId={statusFilter}
          onChange={setStatusFilter}
          tabs={[
            { id: 'all', label: 'همه پرونده‌ها', count: serviceCases.length },
            { id: 'open', label: 'جدید و باز' },
            { id: 'waiting', label: 'در انتظار پاسخ' },
            { id: 'escalated', label: 'ارجاع / تشدیدشده' },
            { id: 'resolved', label: 'حل‌شده' },
            { id: 'closed', label: 'بسته‌شده' },
          ]}
        />
        <OceanButton
          size="sm"
          variant="primary"
          disabled={!v2.hasPermission('manage_service_cases')}
          onClick={() => setShowCreateCase((s) => !s)}
        >
          <LifeBuoy className="w-3.5 h-3.5" />
          <span>{showCreateCase ? 'بستن فرم پرونده' : 'ثبت پرونده خدمات مشتری'}</span>
        </OceanButton>
      </div>

      {showCreateCase && (
        <OceanPanel className="p-4 space-y-3 border-[#2563EB]/40 bg-blue-50/20 dark:bg-blue-950/10">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">ثبت پرونده خدمات / درخواست مشتری در CRM</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <OceanField label="موضوع پرونده" required>
              <OceanInput value={cSubject} onChange={(e) => setCSubject(e.target.value)} placeholder="مثلاً نیاز به آموزش کاربری تیم فروش" />
            </OceanField>
            <OceanField label="نوع درخواست">
              <OceanSelect
                value={cType}
                onValueChange={(v) => setCType(v as CRMServiceCaseType)}
                options={(Object.keys(SERVICE_CASE_TYPE_LABELS) as CRMServiceCaseType[]).map((k) => ({
                  value: k,
                  label: SERVICE_CASE_TYPE_LABELS[k],
                }))}
              />
            </OceanField>
            <OceanField label="اولویت">
              <OceanSelect
                value={cPriority}
                onValueChange={(v) => setCPriority(v as CRMServiceCasePriority)}
                options={(Object.keys(CASE_PRIORITY_META) as CRMServiceCasePriority[]).map((k) => ({
                  value: k,
                  label: CASE_PRIORITY_META[k].label,
                }))}
              />
            </OceanField>
            <OceanField label="مخاطب مرتبط">
              <OceanSelect
                value={cContactId}
                onValueChange={setCContactId}
                options={[
                  { value: '', label: 'انتخاب مخاطب...' },
                  ...crm.wsActiveContacts.map((c) => ({ value: c.id, label: c.displayName })),
                ]}
              />
            </OceanField>
            <OceanField label="شرکت مرتبط">
              <OceanSelect
                value={cCompanyId}
                onValueChange={setCCompanyId}
                options={[
                  { value: '', label: 'انتخاب شرکت...' },
                  ...crm.wsActiveCompanies.map((co) => ({ value: co.id, label: co.name })),
                ]}
              />
            </OceanField>
            <OceanField label="مسئول رسیدگی">
              <OceanSelect
                value={cAssigneeId}
                onValueChange={setCAssigneeId}
                options={crm.eligibleUsers.map((u) => ({ value: u.userId, label: u.fullName }))}
              />
            </OceanField>
            <OceanField label="فرصت فروش مرتبط (اختیاری)">
              <OceanSelect
                value={cOppId}
                onValueChange={setCOppId}
                options={[
                  { value: '', label: 'بدون فرصت مرتبط' },
                  ...crm.wsOpportunities.map((o) => ({ value: o.id, label: o.title })),
                ]}
              />
            </OceanField>
            <div className="md:col-span-2">
              <OceanField label="شرح کامل درخواست">
                <OceanInput value={cDesc} onChange={(e) => setCDesc(e.target.value)} placeholder="جزئیات گزارش یا درخواست مشتری..." />
              </OceanField>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <OceanButton size="sm" variant="secondary" onClick={() => setShowCreateCase(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              size="sm"
              variant="primary"
              onClick={() => {
                const r = v2.createServiceCase({
                  subject: cSubject,
                  description: cDesc,
                  caseType: cType,
                  priority: cPriority,
                  contactId: cContactId || null,
                  companyId: cCompanyId || null,
                  opportunityId: cOppId || null,
                  assignedUserId: cAssigneeId || null,
                });
                if (r.ok && r.id) {
                  setSelectedCaseId(r.id);
                  setCSubject('');
                  setCDesc('');
                  setShowCreateCase(false);
                }
              }}
            >
              ایجاد پرونده خدمات
            </OceanButton>
          </div>
        </OceanPanel>
      )}

      <OceanDataTable<CRMServiceCase>
        tableId="crm2-service-cases-table"
        rows={filteredCases}
        columns={caseColumns}
        searchPlaceholder="جستجو در شماره، موضوع یا مسئول پرونده..."
        searchPredicate={(c, q) =>
          `${c.caseNumber} ${c.subject} ${c.assignedUserName ?? ''}`.toLowerCase().includes(q.toLowerCase())
        }
        onRowClick={(c) => setSelectedCaseId(c.id)}
        emptyTitle="پرونده خدماتی در این فیلتر یافت نشد"
        emptyDescription="برای ثبت درخواست‌ها، شکایات یا پشتیبانی راه‌اندازی مشتریان، پرونده جدید ایجاد کنید."
      />

      {selectedCase && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <OceanPanel className="xl:col-span-7 p-4 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--ocean-border-subtle)]">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold text-[#2563EB]">{selectedCase.caseNumber}</span>
                  <h3 className="text-[15px] font-bold text-[var(--ocean-ink)]">{selectedCase.subject}</h3>
                  <OceanStatusBadge
                    tone={SERVICE_CASE_STATUS_META[selectedCase.status].tone}
                    label={SERVICE_CASE_STATUS_META[selectedCase.status].label}
                  />
                </div>
                <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-1">
                  بازشده: {selectedCase.openedAt} · اولین پاسخ: {selectedCase.firstResponseAt ?? '—'} · بازگشایی:{' '}
                  {toPersianDigits(selectedCase.reopenCount)} بار
                </p>
              </div>
            </div>

            {selectedCase.description && (
              <p className="text-[12.5px] text-[var(--ocean-ink-secondary)] leading-relaxed">{selectedCase.description}</p>
            )}

            {/* Case Lifecycle Actions */}
            <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3 space-y-2.5">
              <p className="text-[12px] font-bold text-[var(--ocean-ink)]">تغییر وضعیت پرونده خدمات مشتری</p>
              <OceanInput
                value={transitionNote}
                onChange={(e) => setTransitionNote(e.target.value)}
                placeholder="توضیح ارجاع، راه‌حل نهایی یا دلیل بازگشایی..."
              />
              <div className="flex flex-wrap gap-2">
                {(['open', 'waiting_customer', 'waiting_internal', 'escalated', 'resolved', 'closed'] as CRMServiceCaseStatus[]).map(
                  (st) => (
                    <OceanButton
                      key={st}
                      size="sm"
                      variant={st === 'escalated' ? 'danger' : st === 'resolved' ? 'primary' : 'secondary'}
                      disabled={!v2.hasPermission('manage_service_cases') || selectedCase.status === st}
                      onClick={() => {
                        const r = v2.transitionServiceCaseStatus(selectedCase.id, st, transitionNote);
                        if (r.ok) setTransitionNote('');
                      }}
                    >
                      {st === 'open' && (selectedCase.status === 'resolved' || selectedCase.status === 'closed')
                        ? 'بازگشایی پرونده (Reopen)'
                        : SERVICE_CASE_STATUS_META[st].label}
                    </OceanButton>
                  )
                )}
              </div>
            </div>

            {/* Add Internal Note vs Customer Update */}
            <div className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12px] font-bold text-[var(--ocean-ink)]">ثبت یادداشت یا به‌روزرسانی پیگیری پرونده</p>
                <div className="flex items-center gap-2">
                  <ToggleSwitch checked={isInternalNote} onChange={setIsInternalNote} ariaLabel="یادداشت داخلی" />
                  <span className="text-[11.5px] text-[var(--ocean-ink-secondary)]">
                    {isInternalNote ? 'یادداشت داخلی تیم (Internal)' : 'گزارش به‌روزرسانی مشتری (Customer Update)'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <OceanInput
                  value={caseNoteText}
                  onChange={(e) => setCaseNoteText(e.target.value)}
                  placeholder="متن گزارش پیگیری یا تحلیل داخلی..."
                />
                <OceanButton
                  size="sm"
                  variant="primary"
                  disabled={!caseNoteText.trim()}
                  onClick={() => {
                    const r = v2.addServiceCaseNote(selectedCase.id, caseNoteText, isInternalNote);
                    if (r.ok) setCaseNoteText('');
                  }}
                >
                  ثبت
                </OceanButton>
              </div>
            </div>

            <CrmCaseSlaKbAndCsatBox v2={v2} selectedCase={selectedCase} />
          </OceanPanel>

          {/* Service Case Event Timeline */}
          <OceanPanel className="xl:col-span-5 p-4 space-y-3">
            <h4 className="text-[14px] font-bold text-[var(--ocean-ink)]">تاریخچه رویدادهای پرونده (ServiceCaseEvents)</h4>
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {serviceCaseEvents
                .filter((ev) => ev.caseId === selectedCase.id)
                .map((ev) => (
                  <div
                    key={ev.id}
                    className={`rounded-xl border p-3 space-y-1 text-[12px] ${
                      ev.isInternal
                        ? 'border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20'
                        : 'border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--ocean-ink)]">{ev.actorName}</span>
                      <OceanStatusBadge
                        tone={ev.isInternal ? 'warning' : 'info'}
                        label={ev.isInternal ? 'داخلی (Internal)' : 'پیگیری مشتری'}
                      />
                    </div>
                    <p className="text-[var(--ocean-ink-secondary)]">{ev.summary}</p>
                    <p className="text-[10.5px] text-[var(--ocean-ink-muted)]">{ev.createdAt}</p>
                  </div>
                ))}
            </div>
          </OceanPanel>
        </div>
      )}
        </>
      )}
    </div>
  );
};
