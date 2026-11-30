import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileSpreadsheet,
  GitBranch,
  History,
  Kanban,
  Lock,
  Plus,
  ReceiptText,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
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
} from '../../../../shared/ocean-ui/OceanPrimitives';
import { OceanDialog } from '../../../../shared/ocean-ui/OceanOverlays';
import { formatCrmStageDisplayName } from '../../displayFormatters';
import { OceanDataTable, type OceanColumn } from '../../../../shared/ocean-ui/OceanDataTable';
import {
  OceanActiveFilterChips,
  OceanDataStateShell,
  OceanRowActionsMenu,
  OceanViewSwitcher,
} from '../../../../shared/ocean-ui/OceanPresentationPrimitives';
import {
  matchesNormalizedQuery,
  type ActiveFilterChip,
} from '../../../../shared/ocean-ui/tableEngine';
import { Checkbox } from '../../../../components/ui/Checkbox';
import { ToggleSwitch } from '../../../../components/ui/ToggleSwitch';
import { computeWeightedValueToman } from '../../rules';
import type { CRMLead, CRMLeadPriority, CRMLeadSourceType, CRMOpportunity } from '../../types';
import {
  CrmCustomerContractsPanel,
  CrmProductsAndPricebooksPanel,
  CrmSalesOrdersPanel,
} from './CrmSalesCatalogAndContractsSection';
import { resolveProductPriceToman } from '../extendedEngine';
import {
  computeProposalItemTotalToman,
  computeProposalTotalsToman,
  type CRMExtendedLeadStage,
} from '../engine';
import {
  CRM_OPPORTUNITY_STATUS_LABELS,
  PROPOSAL_STATUS_META,
  STAKEHOLDER_INFLUENCE_LABELS,
  type CRMSalesProposal,
  type CRMStakeholderInfluence,
} from '../types';
import type { UseCrmV2Return } from '../useCrmV2';

const EXTENDED_LEAD_STAGE_META: Record<
  CRMExtendedLeadStage,
  { label: string; tone: 'info' | 'warning' | 'success' | 'danger' | 'neutral' }
> = {
  new: { label: 'جدید', tone: 'info' },
  assigned: { label: 'تخصیص‌یافته', tone: 'info' },
  contacted: { label: 'تماس گرفته شده', tone: 'info' },
  nurturing: { label: 'در حال پرورش (Nurturing)', tone: 'warning' },
  in_qualification: { label: 'در حال صلاحیت‌سنجی', tone: 'warning' },
  qualified: { label: 'واجد شرایط (Qualified)', tone: 'success' },
  unqualified: { label: 'فاقد شرایط', tone: 'danger' },
  converted: { label: 'تبدیل‌شده به فرصت', tone: 'success' },
  closed: { label: 'بسته‌شده', tone: 'neutral' },
};

const LEAD_SOURCE_LABELS: Record<CRMLeadSourceType, string> = {
  manual: 'ثبت دستی',
  form_submission: 'فرم‌ساز',
  campaign: 'کمپین',
  event: 'رویداد',
  registration: 'ثبت‌نام',
  referral: 'معرفی و ارجاع',
  import: 'ورود گروهی',
  other: 'سایر',
};

const PRIORITY_LABELS: Record<CRMLeadPriority, string> = {
  low: 'کم',
  medium: 'متوسط',
  high: 'زیاد',
  urgent: 'فوری',
};

/* =================================================================================
 * GROUP C — LEAD MANAGEMENT, WEIGHTED QUALIFICATION & CONVERSION
 * ================================================================================= */

export const CrmLeadsSection: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm } = v2;
  const [queueFilter, setQueueFilter] = useState<string>('all');
  const [selectedLeadId, setSelectedLeadId] = useState<string>(crm.wsLeads[0]?.id ?? '');
  const [showCreateLead, setShowCreateLead] = useState(false);

  // Create Lead V2 state
  const [lTitle, setLTitle] = useState('');
  const [lContactId, setLContactId] = useState('');
  const [lCompanyId, setLCompanyId] = useState('');
  const [lSourceType, setLSourceType] = useState<CRMLeadSourceType>('manual');
  const [lSourceId, setLSourceId] = useState('');
  const [lCampaignId, setLCampaignId] = useState('');
  const [lOwnerId, setLOwnerId] = useState('');
  const [lAutoAssign, setLAutoAssign] = useState(true);
  const [lPriority, setLPriority] = useState<CRMLeadPriority>('medium');
  const [lExpectedVal, setLExpectedVal] = useState('35000000');
  const [lDecisionDate, setLDecisionDate] = useState('2026-12-20');
  const [lDesc, setLDesc] = useState('');

  // Weighted Qualification state
  const [qualResponses, setQualResponses] = useState<Record<string, string>>({});
  const [qualReasonCode, setQualReasonCode] = useState('BANT_REVIEW');
  const [qualNotes, setQualNotes] = useState('');
  const [disqualReason, setDisqualReason] = useState('');

  // Conversion Workbench state
  const [showConvertBox, setShowConvertBox] = useState(false);
  const [convPipeId, setConvPipeId] = useState('');
  const [convStageId, setConvStageId] = useState('');
  const [convTitle, setConvTitle] = useState('');
  const [convVal, setConvVal] = useState('45000000');
  const [convCloseDate, setConvCloseDate] = useState('2026-12-28');

  // Lead Source Catalog form
  const [srcCode, setSrcCode] = useState('');
  const [srcName, setSrcName] = useState('');
  const [srcChannel, setSrcChannel] = useState<CRMLeadSourceType>('referral');
  const [srcDesc, setSrcDesc] = useState('');

  const [leadSourceFilter, setLeadSourceFilter] = useState<string>('all');
  const [leadPriorityFilter, setLeadPriorityFilter] = useState<string>('all');

  const getExtendedStage = (lead: CRMLead): CRMExtendedLeadStage =>
    v2.leadExtensions.find((e) => e.leadId === lead.id)?.extendedStage ?? lead.status;

  const filteredLeads = useMemo(() => {
    return crm.wsLeads.filter((l) => {
      const extStage = getExtendedStage(l);
      if (leadSourceFilter !== 'all' && l.sourceType !== leadSourceFilter) return false;
      if (leadPriorityFilter !== 'all' && l.priority !== leadPriorityFilter) return false;
      if (queueFilter === 'all') return true;
      if (queueFilter === 'new') return extStage === 'new';
      if (queueFilter === 'unassigned') return !l.assignedUserId && l.status !== 'converted' && l.status !== 'closed';
      if (queueFilter === 'working')
        return extStage === 'assigned' || extStage === 'contacted' || extStage === 'nurturing' || extStage === 'in_qualification';
      if (queueFilter === 'qualified') return l.status === 'qualified';
      if (queueFilter === 'converted') return l.status === 'converted';
      if (queueFilter === 'disqualified') return l.status === 'unqualified' || l.status === 'closed';
      return true;
    });
  }, [crm.wsLeads, v2.leadExtensions, queueFilter, leadSourceFilter, leadPriorityFilter]);

  const leadFilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (leadSourceFilter !== 'all') {
      chips.push({
        id: 'source',
        label: 'منبع',
        valueLabel: LEAD_SOURCE_LABELS[leadSourceFilter as CRMLeadSourceType] ?? leadSourceFilter,
        onRemove: () => setLeadSourceFilter('all'),
      });
    }
    if (leadPriorityFilter !== 'all') {
      chips.push({
        id: 'priority',
        label: 'اولویت',
        valueLabel: PRIORITY_LABELS[leadPriorityFilter as CRMLeadPriority] ?? leadPriorityFilter,
        onRemove: () => setLeadPriorityFilter('all'),
      });
    }
    return chips;
  }, [leadSourceFilter, leadPriorityFilter]);

  const selectedLead = useMemo(
    () => crm.wsLeads.find((l) => l.id === selectedLeadId) ?? filteredLeads[0] ?? crm.wsLeads[0] ?? null,
    [crm.wsLeads, filteredLeads, selectedLeadId]
  );
  const selectedLeadExt = useMemo(
    () => (selectedLead ? v2.leadExtensions.find((e) => e.leadId === selectedLead.id) ?? null : null),
    [selectedLead, v2.leadExtensions]
  );
  const selectedLeadStage: CRMExtendedLeadStage = selectedLead ? getExtendedStage(selectedLead) : 'new';

  const leadColumns: OceanColumn<CRMLead>[] = [
    {
      id: 'title',
      label: 'عنوان سرنخ و کد',
      sortable: true,
      sortValue: (l) => l.title,
      render: (l) => {
        const ext = v2.leadExtensions.find((e) => e.leadId === l.id);
        return (
          <div className="space-y-0.5">
            <div className="font-semibold text-[var(--ocean-ink)] flex items-center gap-1.5 flex-wrap">
              <span>{l.title}</span>
              {ext?.leadCode && (
                <span className="text-[10.5px] font-mono text-[var(--ocean-ink-muted)]">{ext.leadCode}</span>
              )}
              {ext?.ownerLocked && <Lock className="w-3 h-3 text-amber-600" />}
            </div>
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">
              منبع: {LEAD_SOURCE_LABELS[l.sourceType]} · مسئول: {l.assignedUserName ?? 'تخصیص‌نیافته'} · اولویت:{' '}
              {PRIORITY_LABELS[l.priority]}
            </p>
          </div>
        );
      },
    },
    {
      id: 'stage',
      label: 'مرحله چرخه عمر',
      groupValue: (l) => EXTENDED_LEAD_STAGE_META[getExtendedStage(l)].label,
      render: (l) => {
        const st = getExtendedStage(l);
        return <OceanStatusBadge tone={EXTENDED_LEAD_STAGE_META[st].tone} label={EXTENDED_LEAD_STAGE_META[st].label} />;
      },
    },
    {
      id: 'score',
      label: 'امتیاز وزنی',
      sortable: true,
      sortValue: (l) => l.qualification.score,
      render: (l) => (
        <span className="font-bold tabular-nums text-[var(--tadbir-primary-text)]">
          {toPersianDigits(l.qualification.score)} / ۱۰۰
        </span>
      ),
    },
    {
      id: 'value',
      label: 'ارزش برآوردی',
      sortable: true,
      sortValue: (l) => l.expectedValueToman ?? null,
      hideInSimple: true,
      render: (l) => (
        <span className="text-[12px] tabular-nums">
          {l.expectedValueToman !== null ? formatToman(l.expectedValueToman) : 'نامشخص'}
        </span>
      ),
    },
    {
      id: 'select',
      label: 'عملیات',
      align: 'left',
      render: (l) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <OceanButton
            size="sm"
            variant={selectedLead?.id === l.id ? 'primary' : 'secondary'}
            onClick={() => {
              setSelectedLeadId(l.id);
              setShowConvertBox(false);
            }}
          >
            {selectedLead?.id === l.id ? 'در حال بررسی' : 'صلاحیت‌سنجی'}
          </OceanButton>
          <OceanRowActionsMenu
            label={`عملیات ${l.title}`}
            items={[
              {
                id: 'assign-rule',
                label: 'تخصیص بر اساس قاعده',
                disabled: !v2.hasPermission('manage_leads') || l.status === 'converted',
                onSelect: () => v2.assignLeadViaRules(l.id),
              },
              {
                id: 'convert-lead',
                label: 'تبدیل به فرصت فروش',
                disabled:
                  !v2.hasPermission('convert_leads') ||
                  l.status !== 'qualified' ||
                  Boolean(l.convertedOpportunityId),
                onSelect: () => {
                  setSelectedLeadId(l.id);
                  openConvertWorkbench(l);
                },
              },
            ]}
          />
        </div>
      ),
    },
  ];

  const openConvertWorkbench = (lead: CRMLead) => {
    const defPipe = crm.wsPipelines.find((p) => p.status === 'active');
    const firstStage = crm.wsStages.find((s) => s.pipelineId === defPipe?.id && !s.isTerminal);
    setConvPipeId(defPipe?.id ?? '');
    setConvStageId(firstStage?.id ?? '');
    setConvTitle(lead.title);
    setConvVal(String(lead.expectedValueToman ?? 40_000_000));
    setShowConvertBox(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <OceanSegmentedTabs
          activeId={queueFilter}
          onChange={setQueueFilter}
          tabs={[
            { id: 'all', label: 'همه سرنخ‌ها', count: crm.wsLeads.length },
            { id: 'new', label: 'جدید' },
            { id: 'unassigned', label: 'بدون مسئول' },
            { id: 'working', label: 'در حال پیگیری و ارزیابی' },
            { id: 'qualified', label: 'واجد شرایط' },
            { id: 'converted', label: 'تبدیل‌شده' },
            { id: 'disqualified', label: 'رد / بسته‌شده' },
            { id: 'sources', label: 'منابع سرنخ', count: v2.leadSources.length },
          ]}
        />
        <OceanButton
          size="sm"
          variant="primary"
          disabled={!v2.hasPermission('manage_leads')}
          onClick={() => setShowCreateLead((s) => !s)}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{showCreateLead ? 'بستن فرم سرنخ' : 'ثبت سرنخ جدید'}</span>
        </OceanButton>
      </div>

      {/* Inline Create Lead V2 Workbench */}
      {showCreateLead && (
        <OceanPanel className="p-4 space-y-4 !border-[var(--tadbir-primary-border)] !bg-[var(--tadbir-info-bg)]">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">فرم ثبت سرنخ فروش جدید (با تخصیص هوشمند)</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <OceanField label="عنوان سرنخ" required>
              <OceanInput value={lTitle} onChange={(e) => setLTitle(e.target.value)} placeholder="مثلاً استقرار سامانه برای شرکت سپهر" />
            </OceanField>
            <OceanField label="مخاطب مرتبط">
              <OceanSelect
                value={lContactId}
                onValueChange={setLContactId}
                options={[
                  { value: '', label: 'انتخاب مخاطب...' },
                  ...crm.wsActiveContacts.map((c) => ({ value: c.id, label: c.displayName })),
                ]}
              />
            </OceanField>
            <OceanField label="شرکت مرتبط">
              <OceanSelect
                value={lCompanyId}
                onValueChange={setLCompanyId}
                options={[
                  { value: '', label: 'انتخاب شرکت...' },
                  ...crm.wsActiveCompanies.map((co) => ({ value: co.id, label: co.name })),
                ]}
              />
            </OceanField>
            <OceanField label="کانال ورودی">
              <OceanSelect
                value={lSourceType}
                onValueChange={(v) => setLSourceType(v as CRMLeadSourceType)}
                options={(Object.keys(LEAD_SOURCE_LABELS) as CRMLeadSourceType[]).map((k) => ({
                  value: k,
                  label: LEAD_SOURCE_LABELS[k],
                }))}
              />
            </OceanField>
            <OceanField label="منبع سرنخ از کاتالوگ">
              <OceanSelect
                value={lSourceId}
                onValueChange={setLSourceId}
                options={[
                  { value: '', label: 'انتخاب منبع کاتالوگ...' },
                  ...v2.leadSources.map((s) => ({ value: s.id, label: s.name })),
                ]}
              />
            </OceanField>
            <OceanField label="کمپین مرتبط">
              <OceanSelect
                value={lCampaignId}
                onValueChange={setLCampaignId}
                options={[
                  { value: '', label: 'بدون کمپین' },
                  ...crm.wsCampaigns.map((cp) => ({ value: cp.id, label: cp.name })),
                ]}
              />
            </OceanField>
            <OceanField label="اولویت">
              <OceanSelect
                value={lPriority}
                onValueChange={(v) => setLPriority(v as CRMLeadPriority)}
                options={(Object.keys(PRIORITY_LABELS) as CRMLeadPriority[]).map((k) => ({
                  value: k,
                  label: PRIORITY_LABELS[k],
                }))}
              />
            </OceanField>
            <OceanField label="ارزش برآوردی (تومان)">
              <OceanInput type="number" value={lExpectedVal} onChange={(e) => setLExpectedVal(e.target.value)} dir="ltr" />
            </OceanField>
            <OceanField label="تاریخ تصمیم‌گیری مورد انتظار">
              <OceanInput type="date" value={lDecisionDate} onChange={(e) => setLDecisionDate(e.target.value)} dir="ltr" />
            </OceanField>
            <OceanField label="مسئول دستی (در صورت خالی بودن از قاعده خودکار استفاده می‌شود)">
              <OceanSelect
                value={lOwnerId}
                onValueChange={setLOwnerId}
                options={[
                  { value: '', label: 'بدون انتخاب دستی (اجرای قاعده تخصیص)' },
                  ...crm.eligibleUsers.map((u) => ({ value: u.userId, label: u.fullName })),
                ]}
              />
            </OceanField>
            <div className="md:col-span-2">
              <OceanField label="توضیحات نیاز مشتری">
                <OceanInput value={lDesc} onChange={(e) => setLDesc(e.target.value)} placeholder="خلاصه درخواست اولیه..." />
              </OceanField>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ToggleSwitch checked={lAutoAssign} onChange={setLAutoAssign} ariaLabel="تخصیص خودکار سرنخ" />
              <span className="text-[12px] text-[var(--ocean-ink-secondary)]">
                اعمال قواعد تخصیص خودکار فضای کاری در صورت نبود مسئول دستی
              </span>
            </div>
            <div className="flex items-center gap-2">
              <OceanButton variant="secondary" onClick={() => setShowCreateLead(false)}>
                انصراف
              </OceanButton>
              <OceanButton
                variant="primary"
                onClick={() => {
                  const r = v2.createLeadV2({
                    title: lTitle,
                    contactId: lContactId || null,
                    companyId: lCompanyId || null,
                    sourceType: lSourceType,
                    leadSourceId: lSourceId || null,
                    campaignId: lCampaignId || null,
                    assignedUserId: lOwnerId || null,
                    priority: lPriority,
                    expectedValueToman: Number(lExpectedVal) || null,
                    expectedDecisionDate: lDecisionDate || null,
                    description: lDesc,
                    useAssignmentRule: lAutoAssign,
                  });
                  if (r.ok && r.id) {
                    setSelectedLeadId(r.id);
                    setLTitle('');
                    setLDesc('');
                    setShowCreateLead(false);
                  }
                }}
              >
                ثبت سرنخ فروش
              </OceanButton>
            </div>
          </div>
        </OceanPanel>
      )}

      {/* Lead Sources Catalog Tab */}
      {queueFilter === 'sources' ? (
        <OceanPanel className="p-4 space-y-4">
          <h3 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">کاتالوگ منابع جذب سرنخ (Lead Sources)</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {v2.leadSources.map((src) => (
              <div
                key={src.id}
                className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 flex items-center justify-between gap-2 text-[12px]"
              >
                <div>
                  <p className="font-bold text-[var(--ocean-ink)]">
                    {src.name} <span className="font-mono text-[11px] text-[var(--ocean-ink-muted)]">({src.code})</span>
                  </p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">{src.description}</p>
                </div>
                <OceanStatusBadge tone="info" label={LEAD_SOURCE_LABELS[src.channelType]} />
              </div>
            ))}
          </div>
          <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3 space-y-2.5">
            <p className="text-[12.5px] font-bold text-[var(--ocean-ink)]">افزودن منبع سرنخ جدید</p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <OceanInput value={srcCode} onChange={(e) => setSrcCode(e.target.value)} placeholder="کد (مثلاً WEB-DEMO)" dir="ltr" />
              <OceanInput value={srcName} onChange={(e) => setSrcName(e.target.value)} placeholder="عنوان منبع سرنخ" />
              <OceanSelect
                value={srcChannel}
                onValueChange={(v) => setSrcChannel(v as CRMLeadSourceType)}
                options={(Object.keys(LEAD_SOURCE_LABELS) as CRMLeadSourceType[]).map((k) => ({
                  value: k,
                  label: LEAD_SOURCE_LABELS[k],
                }))}
              />
              <OceanButton
                size="sm"
                variant="primary"
                disabled={!srcName.trim()}
                onClick={() => {
                  const r = v2.createLeadSource({ code: srcCode, name: srcName, channelType: srcChannel, description: srcDesc });
                  if (r.ok) {
                    setSrcCode('');
                    setSrcName('');
                    setSrcDesc('');
                  }
                }}
              >
                ثبت منبع
              </OceanButton>
            </div>
            <OceanInput value={srcDesc} onChange={(e) => setSrcDesc(e.target.value)} placeholder="توضیحات کانال..." />
          </div>
        </OceanPanel>
      ) : (
        <>
          <OceanDataTable<CRMLead>
            tableId="crm2-leads-table"
            rows={filteredLeads}
            totalUnfilteredCount={crm.wsLeads.length}
            columns={leadColumns}
            viewModes={['table', 'list']}
            renderCompactItem={(l) => {
              const st = getExtendedStage(l);
              return {
                id: l.id,
                title: l.title,
                subtitle: `منبع: ${LEAD_SOURCE_LABELS[l.sourceType]} · مسئول: ${l.assignedUserName ?? 'تخصیص‌نیافته'}`,
                metaText: `امتیاز ${toPersianDigits(l.qualification.score)}/۱۰۰ · ${
                  l.expectedValueToman !== null ? formatToman(l.expectedValueToman) : 'ارزش نامشخص'
                }`,
                status: {
                  tone: EXTENDED_LEAD_STAGE_META[st].tone,
                  label: EXTENDED_LEAD_STAGE_META[st].label,
                },
                primaryAction: {
                  label: selectedLead?.id === l.id ? 'در حال بررسی' : 'صلاحیت‌سنجی',
                  variant: selectedLead?.id === l.id ? 'primary' : 'secondary',
                  onClick: () => {
                    setSelectedLeadId(l.id);
                    setShowConvertBox(false);
                  },
                },
                overflowActions: [
                  {
                    id: 'assign-list',
                    label: 'تخصیص بر اساس قاعده',
                    disabled: !v2.hasPermission('manage_leads') || l.status === 'converted',
                    onSelect: () => v2.assignLeadViaRules(l.id),
                  },
                  {
                    id: 'convert-list',
                    label: 'تبدیل به فرصت فروش',
                    disabled:
                      !v2.hasPermission('convert_leads') ||
                      l.status !== 'qualified' ||
                      Boolean(l.convertedOpportunityId),
                    onSelect: () => {
                      setSelectedLeadId(l.id);
                      openConvertWorkbench(l);
                    },
                  },
                ],
              };
            }}
            searchPlaceholder="جستجو در عنوان سرنخ، مسئول یا منبع..."
            searchPredicate={(l, q) =>
              matchesNormalizedQuery(
                [l.title, l.assignedUserName, LEAD_SOURCE_LABELS[l.sourceType]],
                q
              )
            }
            progressiveFilters={
              <>
                <OceanSelect
                  size="sm"
                  fullWidth={false}
                  aria-label="فیلتر منبع سرنخ"
                  value={leadSourceFilter}
                  onValueChange={setLeadSourceFilter}
                  options={[
                    { value: 'all', label: 'همه منابع' },
                    ...(Object.keys(LEAD_SOURCE_LABELS) as CRMLeadSourceType[]).map((k) => ({
                      value: k,
                      label: LEAD_SOURCE_LABELS[k],
                    })),
                  ]}
                />
                <OceanSelect
                  size="sm"
                  fullWidth={false}
                  aria-label="فیلتر اولویت سرنخ"
                  value={leadPriorityFilter}
                  onValueChange={setLeadPriorityFilter}
                  options={[
                    { value: 'all', label: 'همه اولویت‌ها' },
                    ...(Object.keys(PRIORITY_LABELS) as CRMLeadPriority[]).map((k) => ({
                      value: k,
                      label: PRIORITY_LABELS[k],
                    })),
                  ]}
                />
              </>
            }
            activeFilterChips={leadFilterChips}
            onResetFilters={() => {
              setLeadSourceFilter('all');
              setLeadPriorityFilter('all');
            }}
            onRowClick={(l) => {
              setSelectedLeadId(l.id);
              setShowConvertBox(false);
            }}
            emptyTitle="سرنخی در این فیلتر یافت نشد"
            emptyDescription="فیلتر صف را تغییر دهید یا سرنخ جدید ثبت کنید."
          />

          {/* Selected Lead Qualification & Conversion Workbench */}
          {selectedLead && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              <OceanPanel className="xl:col-span-7 p-4 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--ocean-border-subtle)]">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[15px] font-bold text-[var(--ocean-ink)]">{selectedLead.title}</h3>
                      <OceanStatusBadge
                        tone={EXTENDED_LEAD_STAGE_META[selectedLeadStage].tone}
                        label={EXTENDED_LEAD_STAGE_META[selectedLeadStage].label}
                      />
                    </div>
                    <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-1">
                      کد: {selectedLeadExt?.leadCode ?? '—'} · مسئول: {selectedLead.assignedUserName ?? 'تخصیص‌نیافته'} ·
                      تعداد تلاش تماس: {toPersianDigits(selectedLeadExt?.contactAttemptsCount ?? 0)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      disabled={!v2.hasPermission('manage_leads') || selectedLead.status === 'converted'}
                      onClick={() => v2.assignLeadViaRules(selectedLead.id)}
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>تخصیص بر اساس قاعده</span>
                    </OceanButton>
                    {selectedLead.status === 'qualified' && !selectedLead.convertedOpportunityId && (
                      <OceanButton
                        size="sm"
                        variant="primary"
                        disabled={!v2.hasPermission('convert_leads')}
                        onClick={() => openConvertWorkbench(selectedLead)}
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        <span>تبدیل صریح به فرصت فروش</span>
                      </OceanButton>
                    )}
                  </div>
                </div>

                {/* Stage Transition Controls */}
                {selectedLead.status !== 'converted' && (
                  <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3 space-y-2.5">
                    <p className="text-[12px] font-bold text-[var(--ocean-ink)]">تغییر مرحله چرخه عمر سرنخ (با محافظت انتقال)</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {(['assigned', 'contacted', 'nurturing', 'in_qualification', 'qualified'] as CRMExtendedLeadStage[]).map(
                        (st) => (
                          <OceanButton
                            key={st}
                            size="sm"
                            variant={selectedLeadStage === st ? 'primary' : 'secondary'}
                            disabled={!v2.hasPermission('manage_leads') || selectedLeadStage === st}
                            onClick={() =>
                              v2.transitionLeadStageV2({
                                leadId: selectedLead.id,
                                nextStage: st,
                                incrementContactAttempt: st === 'contacted',
                              })
                            }
                          >
                            {EXTENDED_LEAD_STAGE_META[st].label}
                          </OceanButton>
                        )
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <OceanInput
                        value={disqualReason}
                        onChange={(e) => setDisqualReason(e.target.value)}
                        placeholder="دلیل رد / فاقد شرایط بودن سرنخ (الزامی برای رد)..."
                        className="flex-1 min-w-[200px]"
                      />
                      <OceanButton
                        size="sm"
                        variant="danger"
                        disabled={!v2.hasPermission('manage_leads') || !disqualReason.trim()}
                        onClick={() => {
                          const r = v2.transitionLeadStageV2({
                            leadId: selectedLead.id,
                            nextStage: 'unqualified',
                            disqualificationReason: disqualReason,
                          });
                          if (r.ok) setDisqualReason('');
                        }}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>ثبت فاقد شرایط</span>
                      </OceanButton>
                    </div>
                  </div>
                )}

                {/* Explicit Idempotent Lead Conversion Workbench */}
                {showConvertBox && selectedLead.status === 'qualified' && !selectedLead.convertedOpportunityId && (
                  <div className="rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-3">
                    <p className="text-[13.5px] font-bold text-emerald-800 dark:text-emerald-300">
                      تبدیل صریح و تکرارناپذیر سرنخ به فرصت فروش (Idempotent Conversion)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <OceanField label="عنوان فرصت فروش">
                        <OceanInput value={convTitle} onChange={(e) => setConvTitle(e.target.value)} />
                      </OceanField>
                      <OceanField label="ارزش برآوردی (تومان)">
                        <OceanInput type="number" value={convVal} onChange={(e) => setConvVal(e.target.value)} dir="ltr" />
                      </OceanField>
                      <OceanField label="پایپ‌لاین مقصد">
                        <OceanSelect
                          value={convPipeId}
                          onValueChange={(pid) => {
                            setConvPipeId(pid);
                            const firstSt = crm.wsStages.find((s) => s.pipelineId === pid && !s.isTerminal);
                            setConvStageId(firstSt?.id ?? '');
                          }}
                          options={crm.wsPipelines
                            .filter((p) => p.status === 'active')
                            .map((p) => ({ value: p.id, label: p.name }))}
                        />
                      </OceanField>
                      <OceanField label="مرحله اولیه کاری">
                        <OceanSelect
                          value={convStageId}
                          onValueChange={setConvStageId}
                          options={crm.wsStages
                            .filter((s) => s.pipelineId === convPipeId && !s.isTerminal)
                            .map((s) => ({
                              value: s.id,
                              label: `${formatCrmStageDisplayName(s.name)} (${toPersianDigits(s.defaultProbabilityPercent)}٪)`,
                            }))}
                        />
                      </OceanField>
                      <OceanField label="تاریخ بسته‌شدن مورد انتظار">
                        <OceanInput type="date" value={convCloseDate} onChange={(e) => setConvCloseDate(e.target.value)} dir="ltr" />
                      </OceanField>
                    </div>
                    <div className="flex justify-end gap-2">
                      <OceanButton size="sm" variant="secondary" onClick={() => setShowConvertBox(false)}>
                        انصراف
                      </OceanButton>
                      <OceanButton
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          const r = crm.convertLead({
                            leadId: selectedLead.id,
                            pipelineId: convPipeId,
                            stageId: convStageId,
                            opportunityTitle: convTitle,
                            expectedValueToman: Number(convVal) || 0,
                            expectedCloseDate: convCloseDate || null,
                          });
                          if (r.ok) setShowConvertBox(false);
                        }}
                      >
                        تأیید و ایجاد فرصت فروش
                      </OceanButton>
                    </div>
                  </div>
                )}

                {/* Configurable Weighted Qualification Engine */}
                <div className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-[#2563EB]" />
                      <span>موتور صلاحیت‌سنجی وزنی سرنخ (حد نصاب فعلی: {toPersianDigits(v2.settings.defaultQualificationPassScore)} از ۱۰۰)</span>
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {v2.qualificationCriteria
                      .filter((c) => c.active)
                      .map((crit) => (
                        <OceanField
                          key={crit.id}
                          label={`${crit.label} (وزن ${toPersianDigits(crit.weightPercent)}٪)`}
                          required={crit.requiredForQualification}
                        >
                          <OceanSelect
                            value={qualResponses[crit.id] ?? ''}
                            onValueChange={(v) => setQualResponses((prev) => ({ ...prev, [crit.id]: v }))}
                            options={[
                              { value: '', label: 'انتخاب سطح ارزیابی...' },
                              ...crit.options.map((opt) => ({
                                value: opt.value,
                                label: `${opt.label} (${toPersianDigits(opt.points)} امتیاز)`,
                              })),
                            ]}
                          />
                        </OceanField>
                      ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <OceanInput
                      value={qualReasonCode}
                      onChange={(e) => setQualReasonCode(e.target.value)}
                      placeholder="کد نتیجه (مثلاً BANT_PASS)"
                      dir="ltr"
                    />
                    <OceanInput
                      value={qualNotes}
                      onChange={(e) => setQualNotes(e.target.value)}
                      placeholder="یادداشت تحلیلی کارشناس..."
                    />
                  </div>
                  <OceanButton
                    size="sm"
                    variant="primary"
                    disabled={!v2.hasPermission('manage_leads') || selectedLead.status === 'converted'}
                    onClick={() => {
                      v2.runWeightedLeadQualification({
                        leadId: selectedLead.id,
                        responses: qualResponses,
                        reasonCode: qualReasonCode,
                        notes: qualNotes,
                      });
                    }}
                  >
                    محاسبه امتیاز وزنی و ثبت ارزیابی صلاحیت
                  </OceanButton>
                </div>
              </OceanPanel>

              {/* Qualification Assessment History & Conversion Reference */}
              <OceanPanel className="xl:col-span-5 p-4 space-y-3">
                <h4 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
                  <History className="w-4 h-4 text-[#2563EB]" />
                  <span>تاریخچه ارزیابی‌های صلاحیت سرنخ</span>
                </h4>
                {selectedLead.convertedOpportunityId && (
                  <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 text-[12px]">
                    <p className="font-bold text-emerald-700 dark:text-emerald-300">سرنخ به فرصت فروش تبدیل شده است</p>
                    <p className="text-[11.5px] mt-0.5 font-mono">
                      Opportunity ID: {selectedLead.convertedOpportunityId}
                    </p>
                  </div>
                )}
                <div className="space-y-2 max-h-[420px] overflow-y-auto">
                  {v2.qualificationAssessments
                    .filter((a) => a.leadId === selectedLead.id)
                    .map((a) => (
                      <div
                        key={a.id}
                        className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 space-y-1 text-[12px]"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#2563EB] tabular-nums">
                            امتیاز وزنی: {toPersianDigits(a.computedWeightedScore)} / ۱۰۰
                          </span>
                          <OceanStatusBadge
                            tone={a.result === 'qualified' ? 'success' : a.result === 'unqualified' ? 'danger' : 'warning'}
                            label={
                              a.result === 'qualified'
                                ? 'واجد شرایط'
                                : a.result === 'unqualified'
                                  ? 'فاقد شرایط'
                                  : 'نیازمند اطلاعات بیشتر'
                            }
                          />
                        </div>
                        <p className="text-[11.5px] text-[var(--ocean-ink-secondary)]">{a.notes || a.reasonCode}</p>
                        <p className="text-[10.5px] text-[var(--ocean-ink-muted)]">
                          ارزیاب: {a.evaluatedByName} · {a.evaluatedAt}
                        </p>
                      </div>
                    ))}
                  {v2.qualificationAssessments.filter((a) => a.leadId === selectedLead.id).length === 0 && (
                    <p className="text-[12px] text-[var(--ocean-ink-muted)] py-4 text-center">
                      هنوز ارزیابی وزنی جدیدی برای این سرنخ ثبت نشده است.
                    </p>
                  )}
                </div>
              </OceanPanel>
            </div>
          )}
        </>
      )}
    </div>
  );
};

/* =================================================================================
 * GROUP D1 — SALES PIPELINES, STAGES & OPPORTUNITIES 360 DEAL ROOM
 * ================================================================================= */

export const CrmOpportunitiesSection: React.FC<{
  v2: UseCrmV2Return;
  onNavigateSection: (section: string) => void;
}> = ({ v2, onNavigateSection }) => {
  const { crm } = v2;
  const [selectedPipeId, setSelectedPipeId] = useState<string>(
    crm.wsPipelines.find((p) => p.isDefault && p.status === 'active')?.id ?? crm.wsPipelines[0]?.id ?? ''
  );
  const activePipeline = useMemo(
    () =>
      crm.wsPipelines.find((p) => p.id === selectedPipeId && p.status === 'active') ??
      crm.wsPipelines.find((p) => p.status === 'active') ??
      crm.wsPipelines[0] ??
      null,
    [crm.wsPipelines, selectedPipeId]
  );
  const pipeStages = useMemo(
    () => (activePipeline ? crm.wsStages.filter((s) => s.pipelineId === activePipeline.id) : []),
    [activePipeline, crm.wsStages]
  );
  const [oppViewMode, setOppViewMode] = useState<'board' | 'table'>('board');
  const [oppSearch, setOppSearch] = useState('');
  const [oppStatusFilter, setOppStatusFilter] = useState<'all' | 'open' | 'won' | 'lost'>('all');
  const [oppOwnerFilter, setOppOwnerFilter] = useState<string>('all');

  const pipeOpps = useMemo(
    () => (activePipeline ? crm.wsOpportunities.filter((o) => o.pipelineId === activePipeline.id) : crm.wsOpportunities),
    [activePipeline, crm.wsOpportunities]
  );

  const visiblePipeOpps = useMemo(() => {
    return pipeOpps.filter((o) => {
      if (oppStatusFilter !== 'all' && o.status !== oppStatusFilter) return false;
      if (oppOwnerFilter !== 'all' && o.ownerUserId !== oppOwnerFilter) return false;
      if (
        oppSearch.trim() &&
        !matchesNormalizedQuery([o.title, o.ownerName, o.description], oppSearch)
      ) {
        return false;
      }
      return true;
    });
  }, [pipeOpps, oppStatusFilter, oppOwnerFilter, oppSearch]);

  const oppFilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (oppSearch.trim()) {
      chips.push({
        id: 'opp-search',
        label: 'جستجو',
        valueLabel: oppSearch.trim(),
        onRemove: () => setOppSearch(''),
      });
    }
    if (oppStatusFilter !== 'all') {
      chips.push({
        id: 'opp-status',
        label: 'وضعیت',
        valueLabel: CRM_OPPORTUNITY_STATUS_LABELS[oppStatusFilter],
        onRemove: () => setOppStatusFilter('all'),
      });
    }
    if (oppOwnerFilter !== 'all') {
      const ownerLabel =
        crm.eligibleUsers.find((u) => u.userId === oppOwnerFilter)?.fullName ?? oppOwnerFilter;
      chips.push({
        id: 'opp-owner',
        label: 'مالک',
        valueLabel: ownerLabel,
        onRemove: () => setOppOwnerFilter('all'),
      });
    }
    return chips;
  }, [oppSearch, oppStatusFilter, oppOwnerFilter, crm.eligibleUsers]);

  const [selectedOppId, setSelectedOppId] = useState<string>(pipeOpps[0]?.id ?? crm.wsOpportunities[0]?.id ?? '');
  const selectedOpp = useMemo(
    () => crm.wsOpportunities.find((o) => o.id === selectedOppId) ?? pipeOpps[0] ?? null,
    [crm.wsOpportunities, pipeOpps, selectedOppId]
  );
  const selectedOppExt = useMemo(
    () => (selectedOpp ? v2.opportunityExtensions.find((e) => e.opportunityId === selectedOpp.id) ?? null : null),
    [selectedOpp, v2.opportunityExtensions]
  );

  // Create Opportunity & Pipeline & Stage Manager states
  const [showCreateOpp, setShowCreateOpp] = useState(false);
  const [oTitle, setOTitle] = useState('');
  const [oVal, setOVal] = useState('55000000');
  const [oContactId, setOContactId] = useState('');
  const [oCompanyId, setOCompanyId] = useState('');
  const [oCloseDate, setOCloseDate] = useState('2026-12-30');

  const [showStageManager, setShowStageManager] = useState(false);
  const [newPipeName, setNewPipeName] = useState('');
  const [newPipeStages, setNewPipeStages] = useState('کشف نیاز,ارائه دمو,ارسال پیشنهاد,مذاکره نهایی');
  const [removeStageId, setRemoveStageId] = useState('');
  const [migrateToStageId, setMigrateToStageId] = useState('');

  // Deal Room controls
  const [targetStageId, setTargetStageId] = useState('');
  const [lossReasonCode, setLossReasonCode] = useState('');
  const [stageMoveNote, setStageMoveNote] = useState('');
  const [reopenStageId, setReopenStageId] = useState('');
  const [reopenReason, setReopenReason] = useState('');

  // Stakeholder form
  const [stkContactId, setStkContactId] = useState('');
  const [stkRole, setStkRole] = useState('');
  const [stkInfluence, setStkInfluence] = useState<CRMStakeholderInfluence>('decision_maker');
  const [stkIsDm, setStkIsDm] = useState(true);
  const [stkNotes, setStkNotes] = useState('');

  return (
    <div className="space-y-4">
      {/* Explicit Accounting Boundary Callout */}
      <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 px-4 py-2.5 text-[12px] text-[var(--ocean-ink-secondary)] flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>مرز فروش و حسابداری:</strong> نهایی‌شدن موفق یک فرصت در ارتباط با مشتریان به‌صورت خودکار فاکتور مالی یا سند درآمد ثبت نمی‌کند؛ مرجع رسمی صدور فاکتور و حسابداری، بخش مالی است.
        </span>
        <OceanButton size="sm" variant="secondary" onClick={() => onNavigateSection('proposals')}>
          مدیریت پیشنهادهای فروش
        </OceanButton>
      </div>

      {/* Pipeline Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="text-[12.5px] font-bold text-[var(--ocean-ink)] whitespace-nowrap">پایپ‌لاین فعال:</span>
          <div className="w-64 shrink-0">
            <OceanSelect
              value={activePipeline?.id ?? ''}
              onValueChange={setSelectedPipeId}
              options={crm.wsPipelines.map((p) => ({
                value: p.id,
                label: `${p.name}${p.status === 'archived' ? ' (بایگانی)' : ''}`,
              }))}
            />
          </div>
          <OceanButton
            size="sm"
            variant="secondary"
            disabled={!v2.hasPermission('manage_pipelines')}
            onClick={() => setShowStageManager((s) => !s)}
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>{showStageManager ? 'بستن مدیریت مراحل' : 'مدیریت پایپ‌لاین و مراحل'}</span>
          </OceanButton>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <OceanViewSwitcher
            modes={['board', 'table']}
            value={oppViewMode}
            onChange={(m) => setOppViewMode(m === 'table' ? 'table' : 'board')}
            ariaLabel="حالت نمایش فرصت‌های فروش"
          />
          <OceanButton
            size="sm"
            variant="primary"
            disabled={!v2.hasPermission('manage_opportunities') || !activePipeline}
            onClick={() => setShowCreateOpp((s) => !s)}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showCreateOpp ? 'بستن فرم فرصت' : 'ثبت فرصت فروش جدید'}</span>
          </OceanButton>
        </div>
      </div>

      {/* Shared Opportunity Filter Strip (governs both Kanban Board and Table Views) */}
      <div className="ocean-panel p-3 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[200px] max-w-sm">
            <OceanInput
              controlSize="sm"
              clearable
              value={oppSearch}
              onChange={(e) => setOppSearch(e.target.value)}
              placeholder="جستجو در عنوان فرصت یا مالک..."
              aria-label="جستجو در فرصت‌های فروش"
            />
          </div>
          <OceanSelect
            size="sm"
            fullWidth={false}
            aria-label="فیلتر وضعیت فرصت"
            value={oppStatusFilter}
            onValueChange={(v) => setOppStatusFilter(v as 'all' | 'open' | 'won' | 'lost')}
            options={[
              { value: 'all', label: 'همه وضعیت‌ها' },
              { value: 'open', label: 'باز' },
              { value: 'won', label: 'موفق (Won)' },
              { value: 'lost', label: 'از دست رفته (Lost)' },
            ]}
          />
          <OceanSelect
            size="sm"
            fullWidth={false}
            aria-label="فیلتر مالک فرصت"
            value={oppOwnerFilter}
            onValueChange={setOppOwnerFilter}
            options={[
              { value: 'all', label: 'همه مالکان' },
              ...crm.eligibleUsers.map((u) => ({ value: u.userId, label: u.fullName })),
            ]}
          />
        </div>
        <OceanActiveFilterChips
          chips={oppFilterChips}
          onResetAll={
            oppFilterChips.length > 0
              ? () => {
                  setOppSearch('');
                  setOppStatusFilter('all');
                  setOppOwnerFilter('all');
                }
              : undefined
          }
        />
      </div>

      {/* Pipeline & Stage Manager (Reorder + Safe Stage Removal with Migration) */}
      {showStageManager && activePipeline && (
        <OceanPanel className="p-4 space-y-4 border-indigo-200 dark:border-indigo-800">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className="space-y-2.5">
              <p className="text-[13px] font-bold text-[var(--ocean-ink)]">
                مراحل پایپ‌لاین «{activePipeline.name}» (بازچینی و حذف امن با انتقال فرصت‌ها)
              </p>
              <div className="space-y-1.5">
                {pipeStages.map((st) => {
                  const count = pipeOpps.filter((o) => o.stageId === st.id).length;
                  return (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[var(--ocean-surface-muted)] px-3 py-2 text-[12px]"
                    >
                      <div>
                        <span className="font-semibold text-[var(--ocean-ink)]">
                          {toPersianDigits(st.position)}. {st.name}
                        </span>
                        <span className="mr-2 text-[11px] text-[var(--ocean-ink-muted)]">
                          احتمال: {toPersianDigits(st.defaultProbabilityPercent)}٪ · {toPersianDigits(count)} فرصت
                        </span>
                      </div>
                      {!st.isTerminal && (
                        <div className="flex items-center gap-1">
                          <OceanButton
                            size="sm"
                            variant="secondary"
                            onClick={() => v2.reorderPipelineStage(activePipeline.id, st.id, 'up')}
                          >
                            <ArrowUp className="w-3 h-3" />
                          </OceanButton>
                          <OceanButton
                            size="sm"
                            variant="secondary"
                            onClick={() => v2.reorderPipelineStage(activePipeline.id, st.id, 'down')}
                          >
                            <ArrowDown className="w-3 h-3" />
                          </OceanButton>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Safe Stage Removal with Migration */}
              <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20 p-3 space-y-2">
                <p className="text-[12px] font-bold text-amber-800 dark:text-amber-300">
                  حذف مرحله کاری با انتقال اجباری فرصت‌ها و حفظ تاریخچه مراحل
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <OceanSelect
                    value={removeStageId}
                    onValueChange={setRemoveStageId}
                    options={[
                      { value: '', label: 'مرحله قابل حذف...' },
                      ...pipeStages
                        .filter((s) => !s.isTerminal)
                        .map((s) => ({ value: s.id, label: formatCrmStageDisplayName(s.name) })),
                    ]}
                  />
                  <OceanSelect
                    value={migrateToStageId}
                    onValueChange={setMigrateToStageId}
                    options={[
                      { value: '', label: 'مرحله مقصد انتقال...' },
                      ...pipeStages
                        .filter((s) => !s.isTerminal && s.id !== removeStageId)
                        .map((s) => ({ value: s.id, label: formatCrmStageDisplayName(s.name) })),
                    ]}
                  />
                  <OceanButton
                    size="sm"
                    variant="danger"
                    disabled={!removeStageId}
                    onClick={() => {
                      const r = v2.removePipelineStageWithMigration(removeStageId, migrateToStageId || null);
                      if (r.ok) {
                        setRemoveStageId('');
                        setMigrateToStageId('');
                      }
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف و انتقال</span>
                  </OceanButton>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-[13px] font-bold text-[var(--ocean-ink)]">ایجاد پایپ‌لاین فروش جدید</p>
              <OceanField label="نام پایپ‌لاین">
                <OceanInput value={newPipeName} onChange={(e) => setNewPipeName(e.target.value)} placeholder="مثلاً فروش سازمانی B2B" />
              </OceanField>
              <OceanField label="مراحل کاری (با ویرگول جدا کنید)">
                <OceanInput value={newPipeStages} onChange={(e) => setNewPipeStages(e.target.value)} />
              </OceanField>
              <div className="flex items-center gap-2">
                <OceanButton
                  size="sm"
                  variant="primary"
                  disabled={!newPipeName.trim()}
                  onClick={() => {
                    const r = crm.createPipeline({
                      name: newPipeName,
                      description: 'جریان فروش اختصاصی فضای کاری',
                      stageNames: newPipeStages.split(','),
                    });
                    if (r.ok && r.id) {
                      setSelectedPipeId(r.id);
                      setNewPipeName('');
                    }
                  }}
                >
                  ساخت پایپ‌لاین
                </OceanButton>
                <OceanButton
                  size="sm"
                  variant="secondary"
                  onClick={() => crm.archivePipeline(activePipeline.id)}
                >
                  بایگانی پایپ‌لاین فعلی
                </OceanButton>
              </div>
            </div>
          </div>
        </OceanPanel>
      )}

      {/* Create Opportunity Form */}
      {showCreateOpp && activePipeline && (
        <OceanPanel className="p-4 space-y-3 !border-[var(--tadbir-primary-border)] !bg-[var(--tadbir-info-bg)]">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">ثبت فرصت فروش مستقیم در «{activePipeline.name}»</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <OceanField label="عنوان فرصت فروش" required>
              <OceanInput value={oTitle} onChange={(e) => setOTitle(e.target.value)} placeholder="مثلاً قرارداد اشتراک سالانه" />
            </OceanField>
            <OceanField label="ارزش برآوردی (تومان)" required>
              <OceanInput type="number" value={oVal} onChange={(e) => setOVal(e.target.value)} dir="ltr" />
            </OceanField>
            <OceanField label="تاریخ بسته‌شدن هدف">
              <OceanInput type="date" value={oCloseDate} onChange={(e) => setOCloseDate(e.target.value)} dir="ltr" />
            </OceanField>
            <OceanField label="مخاطب اصلی">
              <OceanSelect
                value={oContactId}
                onValueChange={setOContactId}
                options={[
                  { value: '', label: 'انتخاب مخاطب...' },
                  ...crm.wsActiveContacts.map((c) => ({ value: c.id, label: c.displayName })),
                ]}
              />
            </OceanField>
            <OceanField label="شرکت">
              <OceanSelect
                value={oCompanyId}
                onValueChange={setOCompanyId}
                options={[
                  { value: '', label: 'انتخاب شرکت...' },
                  ...crm.wsActiveCompanies.map((co) => ({ value: co.id, label: co.name })),
                ]}
              />
            </OceanField>
          </div>
          <div className="flex justify-end gap-2">
            <OceanButton size="sm" variant="secondary" onClick={() => setShowCreateOpp(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              size="sm"
              variant="primary"
              onClick={() => {
                const firstStage = pipeStages.find((s) => !s.isTerminal) ?? pipeStages[0];
                if (!firstStage) return;
                const r = crm.createOpportunity({
                  title: oTitle,
                  pipelineId: activePipeline.id,
                  stageId: firstStage.id,
                  contactId: oContactId || null,
                  companyId: oCompanyId || null,
                  expectedValueToman: Number(oVal) || 0,
                  expectedCloseDate: oCloseDate || null,
                });
                if (r.ok && r.id) {
                  setSelectedOppId(r.id);
                  setOTitle('');
                  setShowCreateOpp(false);
                }
              }}
            >
              ثبت فرصت فروش
            </OceanButton>
          </div>
        </OceanPanel>
      )}

      {/* Stage Kanban Board OR Table View over the exact same filtered dataset */}
      {oppViewMode === 'table' ? (
        <OceanDataTable<CRMOpportunity>
          tableId="crm2-opportunities-table"
          rows={visiblePipeOpps}
          totalUnfilteredCount={pipeOpps.length}
          onResetFilters={() => {
            setOppSearch('');
            setOppStatusFilter('all');
            setOppOwnerFilter('all');
          }}
          columns={[
            {
              id: 'title',
              label: 'عنوان فرصت فروش',
              mandatory: true,
              sortable: true,
              sortValue: (o) => o.title,
              render: (o) => (
                <div className="space-y-0.5">
                  <span className="font-semibold text-[var(--tadbir-text-primary)]">{o.title}</span>
                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                    مالک: {o.ownerName}
                  </p>
                </div>
              ),
            },
            {
              id: 'stage',
              label: 'مرحله فعلی',
              groupValue: (o) => {
                const st = pipeStages.find((s) => s.id === o.stageId);
                return st ? formatCrmStageDisplayName(st.name) : 'نامشخص';
              },
              render: (o) => {
                const st = pipeStages.find((s) => s.id === o.stageId);
                return (
                  <span className="text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">
                    {st ? formatCrmStageDisplayName(st.name) : '—'}
                  </span>
                );
              },
            },
            {
              id: 'value',
              label: 'ارزش برآوردی',
              sortable: true,
              sortValue: (o) => o.expectedValueToman,
              render: (o) => (
                <span className="font-semibold tabular-nums text-[var(--tadbir-primary-text)]">
                  {formatToman(o.expectedValueToman)}
                </span>
              ),
            },
            {
              id: 'weighted',
              label: 'ارزش وزنی',
              sortable: true,
              sortValue: (o) => computeWeightedValueToman(o.expectedValueToman, o.probabilityPercent),
              hideInSimple: true,
              render: (o) => (
                <span className="tabular-nums text-[12px] text-[var(--tadbir-text-secondary)]">
                  {formatToman(computeWeightedValueToman(o.expectedValueToman, o.probabilityPercent))} (
                  {toPersianDigits(o.probabilityPercent)}٪)
                </span>
              ),
            },
            {
              id: 'status',
              label: 'وضعیت',
              render: (o) => (
                <OceanStatusBadge
                  tone={o.status === 'won' ? 'success' : o.status === 'lost' ? 'danger' : 'info'}
                  label={CRM_OPPORTUNITY_STATUS_LABELS[o.status]}
                />
              ),
            },
            {
              id: 'actions',
              label: 'اتاق معامله',
              align: 'left',
              render: (o) => (
                <OceanButton
                  size="sm"
                  variant={selectedOpp?.id === o.id ? 'primary' : 'secondary'}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedOppId(o.id);
                  }}
                >
                  {selectedOpp?.id === o.id ? 'فعال' : 'بررسی معامله'}
                </OceanButton>
              ),
            },
          ]}
          onRowClick={(o) => setSelectedOppId(o.id)}
          emptyTitle="فرصت فروشی با معیارهای فعلی یافت نشد"
          emptyDescription="فیلترهای بالا را پاک کنید یا فرصت جدید ایجاد نمایید."
        />
      ) : (
        <OceanDataStateShell
          state={
            visiblePipeOpps.length === 0
              ? pipeOpps.length === 0 && oppFilterChips.length === 0
                ? 'empty_catalog'
                : 'empty_filtered'
              : 'ready'
          }
          emptyCatalogTitle="فرصت فروشی در این پایپ‌لاین ثبت نشده است"
          emptyCatalogDescription="اولین فرصت فروش را در این پایپ‌لاین ایجاد کنید."
          onResetFilters={() => {
            setOppSearch('');
            setOppStatusFilter('all');
            setOppOwnerFilter('all');
          }}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
            {pipeStages.map((stage) => {
              const stageOpps = visiblePipeOpps.filter((o) => o.stageId === stage.id);
              const stageSum = stageOpps.reduce((s, o) => s + o.expectedValueToman, 0);
              return (
                <div
                  key={stage.id}
                  className="rounded-[18px] border border-[var(--tadbir-border)] bg-[var(--tadbir-surface-subtle)] p-3 space-y-2.5 flex flex-col"
                >
                  <div className="pb-2 border-b border-[var(--tadbir-border-subtle)]">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[12.5px] font-bold text-[var(--tadbir-text-primary)] truncate">
                        {formatCrmStageDisplayName(stage.name)}
                      </span>
                      <span className="text-[11.5px] font-bold text-[var(--tadbir-text-secondary)] tabular-nums shrink-0">
                        {toPersianDigits(stageOpps.length)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums mt-0.5">
                      {formatToman(stageSum)} · احتمال {toPersianDigits(stage.defaultProbabilityPercent)}٪
                    </p>
                  </div>
                  <div className="space-y-2 flex-1">
                    {stageOpps.map((opp) => {
                      const isSelected = selectedOpp?.id === opp.id;
                      const canQuickMove =
                        opp.status === 'open' && v2.hasPermission('manage_opportunities');
                      return (
                        <article
                          key={opp.id}
                          className={`rounded-[14px] border p-2.5 space-y-2 transition-colors ${
                            isSelected
                              ? 'border-[var(--tadbir-primary)] bg-[var(--tadbir-surface-selected)] shadow-xs'
                              : 'border-[var(--tadbir-border)] bg-[var(--tadbir-surface)] hover:border-[var(--tadbir-control-border-hover)]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedOppId(opp.id)}
                            className="w-full text-right cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] rounded"
                          >
                            <p className="text-[12.5px] font-bold text-[var(--tadbir-text-primary)] line-clamp-2">
                              {opp.title}
                            </p>
                            <p className="text-[12px] font-semibold text-[var(--tadbir-primary-text)] tabular-nums mt-1">
                              {formatToman(opp.expectedValueToman)}
                            </p>
                            <p className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums mt-0.5">
                              وزنی:{' '}
                              {formatToman(
                                computeWeightedValueToman(opp.expectedValueToman, opp.probabilityPercent)
                              )}{' '}
                              · {opp.ownerName}
                            </p>
                          </button>

                          {canQuickMove && (
                            <div className="pt-1.5 border-t border-[var(--tadbir-border-subtle)]">
                              <OceanSelect
                                size="xs"
                                aria-label={`تغییر مرحله ${opp.title}`}
                                value={opp.stageId}
                                onValueChange={(nextStageId) => {
                                  if (!nextStageId || nextStageId === opp.stageId) return;
                                  const dest = pipeStages.find((s) => s.id === nextStageId);
                                  if (
                                    dest?.stageCategory === 'lost' &&
                                    v2.settings.requireLossReasonOnLost
                                  ) {
                                    setSelectedOppId(opp.id);
                                    setTargetStageId(nextStageId);
                                    return;
                                  }
                                  const res = crm.moveOpportunityStage({
                                    opportunityId: opp.id,
                                    toStageId: nextStageId,
                                  });
                                  if (res.ok) setSelectedOppId(opp.id);
                                }}
                                options={pipeStages.map((s) => ({
                                  value: s.id,
                                  label: formatCrmStageDisplayName(s.name),
                                }))}
                              />
                            </div>
                          )}
                        </article>
                      );
                    })}
                    {stageOpps.length === 0 && (
                      <p className="text-[11px] text-[var(--tadbir-text-muted)] text-center py-4">
                        بدون فرصت در این مرحله
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </OceanDataStateShell>
      )}

      {/* Selected Opportunity 360 Deal Room */}
      {selectedOpp && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <OceanPanel className="xl:col-span-7 p-4 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--ocean-border-subtle)]">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-[15px] font-bold text-[var(--ocean-ink)]">{selectedOpp.title}</h3>
                  <OceanStatusBadge
                    tone={selectedOpp.status === 'won' ? 'success' : selectedOpp.status === 'lost' ? 'danger' : 'info'}
                    label={CRM_OPPORTUNITY_STATUS_LABELS[selectedOpp.status]}
                  />
                  {selectedOppExt?.reopenCount ? (
                    <OceanStatusBadge
                      tone="warning"
                      label={`بازگشایی: ${toPersianDigits(selectedOppExt.reopenCount)} بار`}
                    />
                  ) : null}
                </div>
                <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-1 tabular-nums">
                  کد: {selectedOppExt?.opportunityCode ?? '—'} · مبلغ: {formatToman(selectedOpp.expectedValueToman)} ·
                  احتمال: {toPersianDigits(selectedOpp.probabilityPercent)}٪ · ارزش وزنی:{' '}
                  {formatToman(computeWeightedValueToman(selectedOpp.expectedValueToman, selectedOpp.probabilityPercent))}
                </p>
              </div>
            </div>

            {/* Move Stage or Controlled Reopen */}
            {selectedOpp.status === 'open' ? (
              <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3 space-y-2.5">
                <p className="text-[12.5px] font-bold text-[var(--ocean-ink)]">انتقال مرحله فرصت فروش</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <OceanSelect
                    value={targetStageId}
                    onValueChange={setTargetStageId}
                    options={[
                      { value: '', label: 'انتخاب مرحله مقصد...' },
                      ...crm.wsStages
                        .filter((s) => s.pipelineId === selectedOpp.pipelineId && s.id !== selectedOpp.stageId)
                        .map((s) => ({ value: s.id, label: formatCrmStageDisplayName(s.name) })),
                    ]}
                  />
                  <OceanSelect
                    value={lossReasonCode}
                    onValueChange={setLossReasonCode}
                    options={[
                      { value: '', label: 'دلیل از دست رفتن معامله (در صورت شکست)...' },
                      ...v2.lossReasons.map((lr) => ({ value: lr.label, label: lr.label })),
                    ]}
                  />
                  <OceanButton
                    size="sm"
                    variant="primary"
                    disabled={!v2.hasPermission('manage_opportunities') || !targetStageId}
                    onClick={() => {
                      const dest = crm.wsStages.find((s) => s.id === targetStageId);
                      if (dest?.stageCategory === 'lost' && v2.settings.requireLossReasonOnLost && !lossReasonCode && !stageMoveNote.trim()) {
                        return;
                      }
                      const r = crm.moveOpportunityStage({
                        opportunityId: selectedOpp.id,
                        toStageId: targetStageId,
                        lostReason: lossReasonCode || stageMoveNote,
                        note: stageMoveNote,
                      });
                      if (r.ok) {
                        setTargetStageId('');
                        setStageMoveNote('');
                        setLossReasonCode('');
                      }
                    }}
                  >
                    اعمال تغییر مرحله
                  </OceanButton>
                </div>
                <OceanInput
                  value={stageMoveNote}
                  onChange={(e) => setStageMoveNote(e.target.value)}
                  placeholder="یادداشت تغییر مرحله یا دلیل شکست..."
                />
              </div>
            ) : (
              <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20 p-3 space-y-2.5">
                <p className="text-[12.5px] font-bold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>بازگشایی کنترل‌شده معامله بسته‌شده</span>
                </p>
                {selectedOpp.lostReason && (
                  <p className="text-[11.5px] text-rose-700 dark:text-rose-300">دلیل شکست ثبت‌شده: {selectedOpp.lostReason}</p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <OceanSelect
                    value={reopenStageId}
                    onValueChange={setReopenStageId}
                    options={[
                      { value: '', label: 'مرحله کاری مقصد...' },
                      ...crm.wsStages
                        .filter((s) => s.pipelineId === selectedOpp.pipelineId && !s.isTerminal)
                        .map((s) => ({ value: s.id, label: formatCrmStageDisplayName(s.name) })),
                    ]}
                  />
                  <OceanInput
                    value={reopenReason}
                    onChange={(e) => setReopenReason(e.target.value)}
                    placeholder="دلیل الزامی بازگشایی..."
                  />
                  <OceanButton
                    size="sm"
                    variant="secondary"
                    disabled={!reopenStageId || reopenReason.trim().length < 3}
                    onClick={() => {
                      const r = v2.reopenClosedOpportunity(selectedOpp.id, reopenStageId, reopenReason);
                      if (r.ok) {
                        setReopenStageId('');
                        setReopenReason('');
                      }
                    }}
                  >
                    بازگشایی فرصت
                  </OceanButton>
                </div>
              </div>
            )}

            {/* Opportunity Stakeholders */}
            <div className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 space-y-2.5">
              <p className="text-[12.5px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                <span>ذی‌نفعان و تصمیم‌گیرندگان معامله</span>
              </p>
              <div className="space-y-1.5">
                {v2.stakeholders
                  .filter((s) => s.opportunityId === selectedOpp.id)
                  .map((stk) => {
                    const ct = crm.wsContacts.find((c) => c.id === stk.contactId);
                    return (
                      <div
                        key={stk.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--ocean-surface-muted)] px-3 py-1.5 text-[12px]"
                      >
                        <div>
                          <span className="font-bold text-[var(--ocean-ink)]">{ct?.displayName ?? stk.contactId}</span> ·{' '}
                          <span>{stk.role}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <OceanStatusBadge
                            tone={stk.influenceType === 'blocker' ? 'danger' : stk.influenceType === 'champion' ? 'success' : 'info'}
                            label={STAKEHOLDER_INFLUENCE_LABELS[stk.influenceType]}
                          />
                          {stk.isDecisionMaker && <OceanStatusBadge tone="warning" label="تصمیم‌گیرنده" />}
                        </div>
                      </div>
                    );
                  })}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
                <OceanSelect
                  value={stkContactId}
                  onValueChange={setStkContactId}
                  options={[
                    { value: '', label: 'انتخاب مخاطب ذی‌نفع...' },
                    ...crm.wsActiveContacts.map((c) => ({ value: c.id, label: c.displayName })),
                  ]}
                />
                <OceanInput value={stkRole} onChange={(e) => setStkRole(e.target.value)} placeholder="سمت در معامله" />
                <OceanSelect
                  value={stkInfluence}
                  onValueChange={(v) => setStkInfluence(v as CRMStakeholderInfluence)}
                  options={(Object.keys(STAKEHOLDER_INFLUENCE_LABELS) as CRMStakeholderInfluence[]).map((k) => ({
                    value: k,
                    label: STAKEHOLDER_INFLUENCE_LABELS[k],
                  }))}
                />
                <OceanButton
                  size="sm"
                  variant="secondary"
                  disabled={!stkContactId}
                  onClick={() => {
                    const r = v2.addOpportunityStakeholder({
                      opportunityId: selectedOpp.id,
                      contactId: stkContactId,
                      role: stkRole,
                      influenceType: stkInfluence,
                      isDecisionMaker: stkIsDm,
                      notes: stkNotes,
                    });
                    if (r.ok) {
                      setStkContactId('');
                      setStkRole('');
                      setStkNotes('');
                    }
                  }}
                >
                  افزودن ذی‌نفع
                </OceanButton>
              </div>
              <Checkbox size="sm" checked={stkIsDm} onChange={setStkIsDm} label="دارای حق امضا / تصمیم‌گیرنده نهایی" />
            </div>
          </OceanPanel>

          {/* Stage History & Linked Proposals */}
          <OceanPanel className="xl:col-span-5 p-4 space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">پیشنهادهای فروش مرتبط</h4>
                <OceanButton size="sm" variant="secondary" onClick={() => onNavigateSection('proposals')}>
                  ایجاد پیشنهاد
                </OceanButton>
              </div>
              {v2.proposals.filter((p) => p.opportunityId === selectedOpp.id).length === 0 ? (
                <p className="text-[12px] text-[var(--ocean-ink-muted)]">پیشنهادی برای این فرصت ثبت نشده است.</p>
              ) : (
                <div className="space-y-1.5">
                  {v2.proposals
                    .filter((p) => p.opportunityId === selectedOpp.id)
                    .map((pr) => (
                      <div
                        key={pr.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--ocean-border-subtle)] px-3 py-2 text-[12px]"
                      >
                        <div>
                          <span className="font-bold font-mono">{pr.proposalNumber}</span> (نسخه{' '}
                          {toPersianDigits(pr.revisionNumber)})
                          <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                            {formatToman(pr.totalToman)}
                          </p>
                        </div>
                        <OceanStatusBadge
                          tone={PROPOSAL_STATUS_META[pr.status].tone}
                          label={PROPOSAL_STATUS_META[pr.status].label}
                        />
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-3 border-t border-[var(--ocean-border-subtle)]">
              <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
                <History className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                <span>تاریخچه تغییرات مرحله</span>
              </h4>
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {crm.wsStageHistories
                  .filter((h) => h.opportunityId === selectedOpp.id)
                  .map((h) => (
                    <div
                      key={h.id}
                      className="rounded-xl bg-[var(--ocean-surface-muted)] px-3 py-2 text-[11.5px] space-y-0.5"
                    >
                      <p className="font-semibold text-[var(--ocean-ink)]">
                        {h.fromStageName ? `${h.fromStageName} ← ` : ''}
                        {h.toStageName}
                      </p>
                      {h.note && <p className="text-[var(--ocean-ink-secondary)]">{h.note}</p>}
                      <p className="text-[10.5px] text-[var(--ocean-ink-muted)]">
                        {h.changedByName} · {h.changedAt}
                      </p>
                    </div>
                  ))}
              </div>
            </div>
          </OceanPanel>
        </div>
      )}
    </div>
  );
};

/* =================================================================================
 * GROUP D2 — SALES PROPOSALS, IMMUTABLE SNAPSHOTS, REVISIONS & INVOICE REQUEST
 * ================================================================================= */

export const CrmProposalsSection: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm, ext } = v2;
  const [salesSubTab, setSalesSubTab] = useState<'proposals' | 'products' | 'orders' | 'contracts'>('proposals');
  const [selectedPropId, setSelectedPropId] = useState<string>(v2.proposals[0]?.id ?? '');
  const [showBuilder, setShowBuilder] = useState(false);

  // Proposal Builder state
  const [pOppId, setPOppId] = useState(crm.wsOpportunities[0]?.id ?? '');
  const [pPartyRef, setPPartyRef] = useState('');
  const [pValidUntil, setPValidUntil] = useState('2026-12-30');
  const [pTerms, setPTerms] = useState('پرداخت ۵۰٪ پیش‌پرداخت و ۵۰٪ پس از استقرار نهایی؛ اعتبار پیشنهاد ۳۰ روز کاری.');
  const [catalogProductId, setCatalogProductId] = useState(ext.products[0]?.id ?? '');
  const [catalogPricebookId, setCatalogPricebookId] = useState(ext.pricebooks[0]?.id ?? '');
  const [pItems, setPItems] = useState<
    Array<{ description: string; quantity: number; unit: string; unitPriceToman: number; discountToman: number; taxToman: number }>
  >([
    {
      description: 'اشتراک سالانه سامانه و ماژول‌های تخصصی',
      quantity: 1,
      unit: 'بسته سالانه',
      unitPriceToman: 45_000_000,
      discountToman: 2_000_000,
      taxToman: 4_300_000,
    },
  ]);
  const [decisionNote, setDecisionNote] = useState('');

  const selectedProp = useMemo(
    () => v2.proposals.find((p) => p.id === selectedPropId) ?? v2.proposals[0] ?? null,
    [v2.proposals, selectedPropId]
  );

  const liveTotals = useMemo(() => computeProposalTotalsToman(pItems), [pItems]);

  const proposalColumns: OceanColumn<CRMSalesProposal>[] = [
    {
      id: 'num',
      label: 'شماره پیشنهاد و نسخه',
      sortable: true,
      sortValue: (p) => p.proposalNumber,
      render: (p) => (
        <div className="space-y-0.5">
          <div className="font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
            <span className="font-mono">{p.proposalNumber}</span>
            <span className="rounded bg-[var(--ocean-surface-muted)] px-1.5 py-0.5 text-[10.5px]">
              نسخه {toPersianDigits(p.revisionNumber)}
            </span>
            {p.lockedSnapshot && <Lock className="w-3 h-3 text-emerald-600" />}
          </div>
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">{p.customerPartyReference}</p>
        </div>
      ),
    },
    {
      id: 'status',
      label: 'وضعیت',
      render: (p) => (
        <OceanStatusBadge tone={PROPOSAL_STATUS_META[p.status].tone} label={PROPOSAL_STATUS_META[p.status].label} />
      ),
    },
    {
      id: 'total',
      label: 'جمع کل قطعی (تومان)',
      sortable: true,
      sortValue: (p) => p.totalToman,
      render: (p) => <span className="font-bold tabular-nums">{formatToman(p.totalToman)}</span>,
    },
    {
      id: 'valid',
      label: 'اعتبار تا',
      render: (p) => <span className="text-[12px] tabular-nums">{p.validUntil}</span>,
    },
    {
      id: 'open',
      label: 'بررسی',
      align: 'left',
      render: (p) => (
        <OceanButton
          size="sm"
          variant={selectedProp?.id === p.id ? 'primary' : 'secondary'}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedPropId(p.id);
          }}
        >
          {selectedProp?.id === p.id ? 'انتخاب‌شده' : 'جزئیات تجاری'}
        </OceanButton>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <OceanSegmentedTabs
        wrap
        activeId={salesSubTab}
        onChange={(id) => setSalesSubTab(id as typeof salesSubTab)}
        tabs={[
          { id: 'proposals', label: 'پیش‌فاکتور و پیشنهادهای فروش', count: v2.proposals.length },
          { id: 'products', label: 'محصولات و دفترچه قیمت', count: ext.products.length },
          { id: 'orders', label: 'سفارش‌های فروش', count: ext.salesOrders.length },
          { id: 'contracts', label: 'قراردادهای مشتریان', count: ext.contracts.length },
        ]}
      />

      {salesSubTab === 'products' && <CrmProductsAndPricebooksPanel v2={v2} />}
      {salesSubTab === 'orders' && <CrmSalesOrdersPanel v2={v2} />}
      {salesSubTab === 'contracts' && <CrmCustomerContractsPanel v2={v2} />}

      {salesSubTab === 'proposals' && (
        <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[12px] text-[var(--ocean-ink-secondary)]">
          پیشنهادهای فروش با محاسبات عدد صحیح تومان، اسنپ‌شات قفل‌شده پس از تأیید، بازنگری نسخه‌ای (Revision N+1) و درخواست صریح فاکتور مالی.
        </div>
        <OceanButton
          size="sm"
          variant="primary"
          disabled={!v2.hasPermission('manage_opportunities') || crm.wsOpportunities.length === 0}
          onClick={() => setShowBuilder((s) => !s)}
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span>{showBuilder ? 'بستن سازنده پیشنهاد' : 'ایجاد پیشنهاد فروش جدید'}</span>
        </OceanButton>
      </div>

      {/* Multi-line Proposal Builder */}
      {showBuilder && (
        <OceanPanel className="p-4 space-y-4 border-[#2563EB]/40 bg-blue-50/20 dark:bg-blue-950/10">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">سازنده پیشنهاد فروش / پیش‌فاکتور تجاری CRM</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <OceanField label="فرصت فروش مرتبط" required>
              <OceanSelect
                value={pOppId}
                onValueChange={setPOppId}
                options={crm.wsOpportunities.map((o) => ({ value: o.id, label: o.title }))}
              />
            </OceanField>
            <OceanField label="نام مخاطب / شرکت طرف پیشنهاد">
              <OceanInput value={pPartyRef} onChange={(e) => setPPartyRef(e.target.value)} placeholder="مثلاً شرکت فناوری آوا" />
            </OceanField>
            <OceanField label="تاریخ اعتبار پیشنهاد">
              <OceanInput type="date" value={pValidUntil} onChange={(e) => setPValidUntil(e.target.value)} dir="ltr" />
            </OceanField>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12.5px] font-bold text-[var(--ocean-ink)]">ردیف‌های تجاری (عدد صحیح تومان)</span>
              <div className="flex flex-wrap items-center gap-2">
                {ext.products.length > 0 && (
                  <>
                    <OceanSelect
                      size="sm"
                      fullWidth={false}
                      value={catalogProductId}
                      onValueChange={setCatalogProductId}
                      options={ext.products.filter((p) => p.active).map((p) => ({ value: p.id, label: `${p.sku} · ${p.name}` }))}
                    />
                    <OceanSelect
                      size="sm"
                      fullWidth={false}
                      value={catalogPricebookId}
                      onValueChange={setCatalogPricebookId}
                      options={[
                        { value: '', label: 'قیمت پایه' },
                        ...ext.pricebooks.map((pb) => ({ value: pb.id, label: pb.name })),
                      ]}
                    />
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const prd = ext.products.find((p) => p.id === catalogProductId);
                        if (!prd) return;
                        const pb = ext.pricebooks.find((x) => x.id === catalogPricebookId) ?? null;
                        const unitPrice = resolveProductPriceToman({ product: prd, pricebook: pb });
                        const taxToman = Math.round((unitPrice * prd.defaultTaxPercent) / 100);
                        setPItems((prev) => [
                          ...prev,
                          {
                            description: `${prd.name} (${prd.sku})`,
                            quantity: 1,
                            unit: prd.unit,
                            unitPriceToman: unitPrice,
                            discountToman: 0,
                            taxToman,
                          },
                        ]);
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>افزودن از کاتالوگ</span>
                    </OceanButton>
                  </>
                )}
                <OceanButton
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setPItems((prev) => [
                      ...prev,
                      { description: 'خدمات آموزش و استقرار', quantity: 1, unit: 'پکیج', unitPriceToman: 12_000_000, discountToman: 0, taxToman: 1_200_000 },
                    ])
                  }
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>افزودن ردیف دستی</span>
                </OceanButton>
              </div>
            </div>
            {pItems.map((it, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center rounded-xl bg-[var(--tadbir-glass-surface)] border border-[var(--ocean-border-subtle)] p-2.5"
              >
                <OceanInput
                  className="md:col-span-4"
                  value={it.description}
                  onChange={(e) =>
                    setPItems((prev) => prev.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))
                  }
                  placeholder="شرح کالا یا خدمت"
                />
                <OceanInput
                  className="md:col-span-1"
                  type="number"
                  value={String(it.quantity)}
                  onChange={(e) =>
                    setPItems((prev) => prev.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) || 1 } : x)))
                  }
                  dir="ltr"
                />
                <OceanInput
                  className="md:col-span-2"
                  type="number"
                  value={String(it.unitPriceToman)}
                  onChange={(e) =>
                    setPItems((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, unitPriceToman: Number(e.target.value) || 0 } : x))
                    )
                  }
                  placeholder="فی (تومان)"
                  dir="ltr"
                />
                <OceanInput
                  className="md:col-span-2"
                  type="number"
                  value={String(it.discountToman)}
                  onChange={(e) =>
                    setPItems((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, discountToman: Number(e.target.value) || 0 } : x))
                    )
                  }
                  placeholder="تخفیف"
                  dir="ltr"
                />
                <OceanInput
                  className="md:col-span-2"
                  type="number"
                  value={String(it.taxToman)}
                  onChange={(e) =>
                    setPItems((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, taxToman: Number(e.target.value) || 0 } : x))
                    )
                  }
                  placeholder="مالیات"
                  dir="ltr"
                />
                <div className="md:col-span-1 text-[11px] font-bold tabular-nums text-left">
                  {formatToman(computeProposalItemTotalToman(it))}
                </div>
              </div>
            ))}
          </div>

          <OceanField label="شرایط تجاری و پرداخت">
            <OceanInput value={pTerms} onChange={(e) => setPTerms(e.target.value)} />
          </OceanField>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--ocean-surface-muted)] px-4 py-3 text-[12.5px]">
            <div className="flex flex-wrap items-center gap-4 tabular-nums">
              <span>جمع ناخالص: {formatToman(liveTotals.subtotalToman)}</span>
              <span>تخفیف: {formatToman(liveTotals.discountToman)}</span>
              <span>مالیات: {formatToman(liveTotals.taxToman)}</span>
              <span className="font-bold text-[#2563EB]">جمع نهایی: {formatToman(liveTotals.totalToman)}</span>
            </div>
            <OceanButton
              size="sm"
              variant="primary"
              onClick={() => {
                const r = v2.createSalesProposal({
                  opportunityId: pOppId,
                  validUntil: pValidUntil,
                  customerPartyReference: pPartyRef,
                  commercialTerms: pTerms,
                  items: pItems,
                });
                if (r.ok && r.id) {
                  setSelectedPropId(r.id);
                  setShowBuilder(false);
                }
              }}
            >
              ذخیره پیش‌نویس پیشنهاد (نسخه ۱)
            </OceanButton>
          </div>
        </OceanPanel>
      )}

      <OceanDataTable<CRMSalesProposal>
        tableId="crm2-proposals-table"
        rows={v2.proposals}
        columns={proposalColumns}
        searchPlaceholder="جستجو بر اساس شماره پیشنهاد یا نام طرف تجاری..."
        searchPredicate={(p, q) =>
          matchesNormalizedQuery([p.proposalNumber, p.customerPartyReference], q)
        }
        onRowClick={(p) => setSelectedPropId(p.id)}
        emptyTitle="پیشنهاد فروشی ثبت نشده است"
        emptyDescription="برای فرصت‌های باز خود پیشنهاد تجاری با ردیف‌های قیمت‌گذاری ایجاد کنید."
      />

      {/* Selected Proposal Detail, Locked Snapshot, Revisions & Explicit Invoice Request */}
      {selectedProp && (
        <OceanPanel className="p-4 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--ocean-border-subtle)]">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-[15.5px] font-bold text-[var(--ocean-ink)]">
                  پیشنهاد فروش <span className="font-mono">{selectedProp.proposalNumber}</span> — نسخه{' '}
                  {toPersianDigits(selectedProp.revisionNumber)}
                </h3>
                <OceanStatusBadge
                  tone={PROPOSAL_STATUS_META[selectedProp.status].tone}
                  label={PROPOSAL_STATUS_META[selectedProp.status].label}
                />
                {selectedProp.financeInvoiceRequestId && (
                  <OceanStatusBadge
                    tone="info"
                    label={`درخواست فاکتور مالی: ${selectedProp.financeInvoiceRequestId}`}
                  />
                )}
              </div>
              <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-1">
                طرف تجاری: {selectedProp.customerPartyReference} · تاریخ صدور: {selectedProp.issueDate} · اعتبار تا:{' '}
                {selectedProp.validUntil}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <OceanButton
                size="sm"
                variant="secondary"
                disabled={!v2.hasPermission('manage_opportunities')}
                onClick={() => {
                  const r = v2.reviseSalesProposal(selectedProp.id);
                  if (r.ok && r.id) setSelectedPropId(r.id);
                }}
              >
                <Copy className="w-3.5 h-3.5" />
                <span>ایجاد نسخه بازنگری (Revision {toPersianDigits(selectedProp.revisionNumber + 1)})</span>
              </OceanButton>
              {selectedProp.status === 'accepted' && !selectedProp.financeInvoiceRequestId && (
                <OceanButton
                  size="sm"
                  variant="primary"
                  onClick={() => v2.createExplicitFinanceInvoiceRequest(selectedProp.id)}
                >
                  <ReceiptText className="w-3.5 h-3.5" />
                  <span>ثبت درخواست صریح فاکتور در ماژول مالی</span>
                </OceanButton>
              )}
              {(selectedProp.status === 'approved' || selectedProp.status === 'presented' || selectedProp.status === 'accepted') && (
                <>
                  <OceanButton
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const res = ext.createSalesOrderFromProposal(selectedProp.id);
                      if (res.ok) setSalesSubTab('orders');
                    }}
                  >
                    <span>تبدیل به سفارش فروش</span>
                  </OceanButton>
                  <OceanButton
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const opp = crm.wsOpportunities.find((o) => o.id === selectedProp.opportunityId);
                      const res = ext.createCustomerContract({
                        title: `قرارداد ${selectedProp.customerPartyReference}`,
                        companyId: opp?.companyId ?? null,
                        contactId: opp?.contactId ?? null,
                        opportunityId: selectedProp.opportunityId,
                        proposalId: selectedProp.id,
                        orderId: null,
                        startDate: v2.today,
                        endDate: '2027-12-29',
                        contractValueToman: selectedProp.totalToman,
                        termsSummary: selectedProp.commercialTerms,
                      });
                      if (res.ok) setSalesSubTab('contracts');
                    }}
                  >
                    <span>ایجاد قرارداد مشتری</span>
                  </OceanButton>
                </>
              )}
            </div>
          </div>

          {/* Immutable Commercial Snapshot Banner */}
          {selectedProp.lockedSnapshot && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 px-4 py-3 text-[12px] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-semibold">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  اسنپ‌شات تجاری قفل‌شده در {selectedProp.lockedSnapshot.lockedAt} توسط {selectedProp.lockedSnapshot.lockedByName} (برای تغییر، نسخه بازنگری جدید بسازید)
                </span>
              </div>
              <span className="font-bold tabular-nums text-emerald-800 dark:text-emerald-200">
                مبلغ قفل‌شده: {formatToman(selectedProp.lockedSnapshot.totalToman)}
              </span>
            </div>
          )}

          {/* Lifecycle Action Bar */}
          <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3 space-y-2.5">
            <p className="text-[12px] font-bold text-[var(--ocean-ink)]">
              چرخه تأیید داخلی و ثبت دستی/نمایشی تصمیم مشتری
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {selectedProp.status === 'draft' && (
                <>
                  <OceanButton
                    size="sm"
                    variant="secondary"
                    onClick={() => v2.transitionProposalStatus(selectedProp.id, 'pending_approval')}
                  >
                    ارسال برای تأیید داخلی
                  </OceanButton>
                  <OceanButton
                    size="sm"
                    variant="primary"
                    disabled={!v2.hasPermission('approve_proposals')}
                    onClick={() => v2.transitionProposalStatus(selectedProp.id, 'approved')}
                  >
                    تأیید داخلی و قفل اسنپ‌شات
                  </OceanButton>
                </>
              )}
              {selectedProp.status === 'pending_approval' && (
                <OceanButton
                  size="sm"
                  variant="primary"
                  disabled={!v2.hasPermission('approve_proposals')}
                  onClick={() => v2.transitionProposalStatus(selectedProp.id, 'approved')}
                >
                  تأیید داخلی پیشنهاد
                </OceanButton>
              )}
              {selectedProp.status === 'approved' && (
                <OceanButton
                  size="sm"
                  variant="primary"
                  onClick={() => v2.transitionProposalStatus(selectedProp.id, 'presented')}
                >
                  ثبت ارائه به مشتری (Presented)
                </OceanButton>
              )}
              {selectedProp.status === 'presented' && (
                <>
                  <OceanInput
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                    placeholder="شرح تصمیم مشتری (ثبت دستی/نمایشی)..."
                    className="max-w-xs"
                  />
                  <OceanButton
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      v2.transitionProposalStatus(selectedProp.id, 'accepted', decisionNote);
                      setDecisionNote('');
                    }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>ثبت پذیرش دستی مشتری (Accepted)</span>
                  </OceanButton>
                  <OceanButton
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      v2.transitionProposalStatus(selectedProp.id, 'rejected', decisionNote);
                      setDecisionNote('');
                    }}
                  >
                    ثبت رد پیشنهاد (Rejected)
                  </OceanButton>
                </>
              )}
              {(selectedProp.status === 'draft' ||
                selectedProp.status === 'pending_approval' ||
                selectedProp.status === 'approved' ||
                selectedProp.status === 'presented') && (
                <OceanButton
                  size="sm"
                  variant="secondary"
                  onClick={() => v2.transitionProposalStatus(selectedProp.id, 'withdrawn')}
                >
                  انصراف (Withdraw)
                </OceanButton>
              )}
            </div>
          </div>

          {/* Line Items Summary Table */}
          <div className="overflow-x-auto rounded-xl border border-[var(--ocean-border-subtle)]">
            <table className="w-full text-[12px] text-right">
              <thead className="bg-[var(--ocean-surface-muted)] text-[var(--ocean-ink-muted)]">
                <tr>
                  <th className="px-3 py-2 font-semibold">شرح ردیف</th>
                  <th className="px-3 py-2 font-semibold">تعداد</th>
                  <th className="px-3 py-2 font-semibold">فی (تومان)</th>
                  <th className="px-3 py-2 font-semibold">تخفیف</th>
                  <th className="px-3 py-2 font-semibold">مالیات</th>
                  <th className="px-3 py-2 font-semibold">جمع ردیف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
                {selectedProp.items.map((it) => (
                  <tr key={it.id} className="bg-[var(--tadbir-glass-surface)]">
                    <td className="px-3 py-2 font-medium text-[var(--ocean-ink)]">{it.description}</td>
                    <td className="px-3 py-2 tabular-nums">
                      {toPersianDigits(it.quantity)} {it.unit}
                    </td>
                    <td className="px-3 py-2 tabular-nums">{formatToman(it.unitPriceToman)}</td>
                    <td className="px-3 py-2 tabular-nums">{formatToman(it.discountToman)}</td>
                    <td className="px-3 py-2 tabular-nums">{formatToman(it.taxToman)}</td>
                    <td className="px-3 py-2 font-bold tabular-nums">{formatToman(it.lineTotalToman)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[12px] text-[var(--ocean-ink-muted)]">شرایط تجاری: {selectedProp.commercialTerms}</p>
        </OceanPanel>
      )}
        </>
      )}
    </div>
  );
};
