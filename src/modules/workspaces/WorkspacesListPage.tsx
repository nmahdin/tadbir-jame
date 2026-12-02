import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layers, Plus } from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { computeOwnerUsageSummary, toPersianDigits } from '../../core/logic/platformRules';
import type { BillingOwnerType, Workspace } from '../../core/types';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanBackendNotice, OceanDialog } from '../../shared/ocean-ui/OceanOverlays';
import { OceanColumn, OceanDataTable } from '../../shared/ocean-ui/OceanDataTable';
import { matchesNormalizedQuery, type ActiveFilterChip } from '../../shared/ocean-ui/tableEngine';
import {
  WORKSPACE_TEMPLATES,
  type WorkspaceTemplateDefinition,
} from '../../core/templates/workspaceTemplates';

export const WorkspacesListPage: React.FC<{ filterOrganizationId?: string }> = ({
  filterOrganizationId,
}) => {
  const navigate = useNavigate();
  const {
    user,
    isBackendConnected,
    workspaces,
    organizations,
    orgMembers,
    subscriptions,
    plans,
    switchEnvironment,
    createWorkspace,
  } = useTadbir();

  const [typeFilter, setTypeFilter] = useState<'all' | 'personal' | 'organization'>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [wsName, setWsName] = useState('');
  const [wsDesc, setWsDesc] = useState('');
  const [wsOwnerChoice, setWsOwnerChoice] = useState<string>(
    filterOrganizationId ? `org:${filterOrganizationId}` : 'personal'
  );
  const [wsTemplateId, setWsTemplateId] =
    useState<WorkspaceTemplateDefinition['id']>('event_program');
  const [formError, setFormError] = useState<string | null>(null);

  const visibleWorkspaces = useMemo(() => {
    return workspaces.filter((ws) => {
      if (filterOrganizationId) {
        return ws.ownerType === 'organization' && ws.ownerId === filterOrganizationId;
      }
      if (typeFilter !== 'all' && ws.ownerType !== typeFilter) return false;
      return true;
    });
  }, [workspaces, filterOrganizationId, typeFilter]);

  // Evaluate live plan quota for selected ownership context
  const selectedOwnerQuotaCheck = useMemo(() => {
    const ownerType: BillingOwnerType = wsOwnerChoice === 'personal' ? 'personal' : 'organization';
    const ownerId = wsOwnerChoice === 'personal' ? user.id : wsOwnerChoice.replace('org:', '');
    const org = ownerType === 'organization' ? organizations.find((o) => o.id === ownerId) : null;
    const sub = subscriptions.find((s) => s.ownerType === ownerType && s.ownerId === ownerId);
    const summary = computeOwnerUsageSummary({
      ownerType,
      ownerId,
      workspaces,
      orgMembers,
      subscription: sub,
      plans,
    });
    return {
      count: summary.workspacesUsed,
      limit: summary.limits.workspaces,
      exceeded: !summary.canCreateWorkspace,
      ownerLabel: ownerType === 'personal' ? 'حساب شخصی' : org?.name ?? 'سازمان',
    };
  }, [wsOwnerChoice, user.id, workspaces, orgMembers, subscriptions, organizations, plans]);

  const handleCreateWorkspace = (e: React.FormEvent) => {
    e.preventDefault();
    const ownerType: BillingOwnerType = wsOwnerChoice === 'personal' ? 'personal' : 'organization';
    const ownerId = wsOwnerChoice === 'personal' ? user.id : wsOwnerChoice.replace('org:', '');
    const res = createWorkspace({
      name: wsName,
      description: wsDesc,
      ownerType,
      ownerId,
      templateId: wsTemplateId,
    });
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    setFormError(null);
    setCreateOpen(false);
    setWsName('');
    setWsDesc('');
    if (res.createdId) {
      navigate(`/workspaces/${res.createdId}`);
    }
  };

  const columns: OceanColumn<Workspace>[] = [
    {
      id: 'name',
      label: 'نام فضای کاری',
      sortable: true,
      sortValue: (w) => w.name,
      render: (w) => (
        <div className="min-w-0">
          <p className="font-semibold text-[var(--ocean-ink)]">{w.name}</p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)] truncate max-w-xs">{w.description}</p>
        </div>
      ),
    },
    {
      id: 'owner',
      label: 'مالک و نوع',
      sortable: true,
      sortValue: (w) => w.ownerName,
      groupValue: (w) => (w.ownerType === 'personal' ? 'فضای کاری شخصی' : 'فضای کاری سازمانی'),
      render: (w) => (
        <div>
          <p className="text-[var(--ocean-ink)]">{w.ownerName}</p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
            {w.ownerType === 'personal' ? 'شخصی' : 'متعلق به سازمان'}
          </p>
        </div>
      ),
    },
    {
      id: 'status',
      label: 'وضعیت',
      groupValue: (w) =>
        w.status === 'active' ? 'فعال' : w.status === 'read_only_over_quota' ? 'عبور از سهمیه' : 'بایگانی',
      render: (w) => (
        <OceanStatusBadge
          tone={
            w.status === 'active'
              ? 'success'
              : w.status === 'read_only_over_quota'
                ? 'warning'
                : 'neutral'
          }
          label={
            w.status === 'active'
              ? 'فعال'
              : w.status === 'read_only_over_quota'
                ? 'عبور از سهمیه (داده‌ها محفوظ)'
                : 'بایگانی'
          }
        />
      ),
    },
    {
      id: 'members',
      label: 'اعضا',
      sortable: true,
      sortValue: (w) => w.memberCount,
      hideInSimple: true,
      render: (w) => <span className="tabular-nums">{toPersianDigits(w.memberCount)} نفر</span>,
    },
    {
      id: 'modules',
      label: 'ماژول‌های فعال',
      sortable: true,
      sortValue: (w) => w.activatedModuleKeys.length,
      render: (w) => (
        <span className="tabular-nums">
          {toPersianDigits(w.activatedModuleKeys.length)} از {toPersianDigits(w.entitledModuleKeys.length)}
        </span>
      ),
    },
    {
      id: 'activity',
      label: 'آخرین فعالیت',
      hideInSimple: true,
      render: (w) => <span className="text-[var(--ocean-ink-muted)] tabular-nums">{w.lastActivityJalali}</span>,
    },
    {
      id: 'actions',
      label: 'اقدام',
      align: 'left',
      render: (w) => (
        <OceanButton
          size="sm"
          variant="secondary"
          onClick={(e) => {
            e.stopPropagation();
            const res = switchEnvironment({ targetShell: 'workspace', targetWorkspaceId: w.id });
            navigate(res.redirectPath);
          }}
        >
          ورود و تنظیمات
        </OceanButton>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {!isBackendConnected && <OceanBackendNotice endpoint="/api/v1/workspaces" compact />}

      <PageSurface className="space-y-5">
        <PageHeader
          eyebrow={filterOrganizationId ? 'مدیریت سازمان · فضاهای کاری' : 'فضاهای کاری'}
          title={filterOrganizationId ? 'فضاهای کاری سازمان' : 'فهرست فضاهای کاری مجاز'}
          subtitle="هر فضای کاری دارای هویت، اعضا، ماژول‌های فعال و داده‌های مجزاست. عضویت در سازمان به‌طور خودکار به معنای دسترسی به همه فضاهای کاری سازمان نیست."
          actions={
            <OceanButton
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setCreateOpen(true)}
            >
              ایجاد فضای کاری جدید
            </OceanButton>
          }
        />

        <OceanDataTable
          tableId={filterOrganizationId ? `org-ws-${filterOrganizationId}` : 'all-workspaces'}
          rows={visibleWorkspaces}
          totalUnfilteredCount={workspaces.filter((ws) =>
            filterOrganizationId
              ? ws.ownerType === 'organization' && ws.ownerId === filterOrganizationId
              : true
          ).length}
          mandatoryColumnIds={['name']}
          columns={columns}
          searchPlaceholder="جستجو در نام فضای کاری یا مالک..."
          searchPredicate={(w, q) =>
            matchesNormalizedQuery([w.name, w.ownerName, w.description], q)
          }
          activeFilterChips={
            !filterOrganizationId && typeFilter !== 'all'
              ? ([
                  {
                    id: 'ws-type',
                    label: 'نوع فضا',
                    valueLabel: typeFilter === 'personal' ? 'فضای شخصی' : 'فضای سازمانی',
                    onRemove: () => setTypeFilter('all'),
                  },
                ] satisfies ActiveFilterChip[])
              : []
          }
          onResetFilters={() => setTypeFilter('all')}
          filters={
            !filterOrganizationId ? (
              <OceanSelect
                aria-label="فیلتر نوع فضای کاری"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | 'personal' | 'organization')}
                className="h-9 w-auto min-w-[160px]"
                options={[
                  { value: 'all', label: 'همه انواع فضاها' },
                  { value: 'personal', label: 'فقط فضای شخصی' },
                  { value: 'organization', label: 'فقط فضاهای سازمانی' },
                ]}
              />
            ) : undefined
          }
          onRowClick={(w) => {
            const res = switchEnvironment({ targetShell: 'workspace', targetWorkspaceId: w.id });
            navigate(res.redirectPath);
          }}
        />
      </PageSurface>

      <OceanDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ایجاد فضای کاری جدید"
        description="ایجاد فضای کاری منوط به سهمیه اشتراک مالک و تأیید سرور بک‌اند است."
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setCreateOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              icon={<Layers className="w-4 h-4" />}
              onClick={handleCreateWorkspace}
              disabled={selectedOwnerQuotaCheck.exceeded}
            >
              ایجاد فضای کاری
            </OceanButton>
          </>
        }
      >
        <form onSubmit={handleCreateWorkspace} className="space-y-4">
          <OceanField label="بستر مالکیت فضای کاری" htmlFor="ws-owner" required>
            <OceanSelect
              id="ws-owner"
              value={wsOwnerChoice}
              onChange={(e) => {
                setWsOwnerChoice(e.target.value);
                setFormError(null);
              }}
              options={[
                ...(!filterOrganizationId ? [{ value: 'personal', label: 'حساب شخصی من' }] : []),
                ...organizations
                  .filter((o) => !filterOrganizationId || o.id === filterOrganizationId)
                  .map((o) => ({ value: `org:${o.id}`, label: `سازمان: ${o.name}` })),
              ]}
            />
          </OceanField>

          <div
            className={`rounded-[12px] p-3 text-[12px] border ${
              selectedOwnerQuotaCheck.exceeded
                ? 'bg-[#FCEEEF] dark:bg-rose-950/30 border-[#F2C6CB] dark:border-rose-800/50 text-[#A92B3A] dark:text-rose-300'
                : 'bg-[var(--ocean-panel)] border-[var(--ocean-border-subtle)] text-[var(--ocean-ink-secondary)]'
            }`}
          >
            وضعیت سهمیه فضای کاری برای «{selectedOwnerQuotaCheck.ownerLabel}»:{' '}
            <strong className="tabular-nums">
              {toPersianDigits(selectedOwnerQuotaCheck.count)} از {toPersianDigits(selectedOwnerQuotaCheck.limit)}
            </strong>
            {selectedOwnerQuotaCheck.exceeded && (
              <span className="block mt-1">
                سقف فضاهای کاری در طرح فعلی پر شده است. برای ایجاد فضای جدید، ارتقای اشتراک لازم است.
              </span>
            )}
          </div>

          <OceanField label="نام فضای کاری" htmlFor="ws-name" required error={formError ?? undefined}>
            <OceanInput
              id="ws-name"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              placeholder="مثلاً: عملیات فروش تهران"
            />
          </OceanField>

          <div className="space-y-2">
            <p className="text-[12.5px] font-medium text-[var(--ocean-ink-secondary)]">
              انتخاب قالب آماده فضای کاری
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {WORKSPACE_TEMPLATES.map((tpl) => {
                const selected = wsTemplateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setWsTemplateId(tpl.id)}
                    className={`text-right rounded-[12px] border p-2.5 transition-all cursor-pointer ${
                      selected
                        ? 'border-[#2563EB] bg-[#EFF6FF]/75 dark:bg-blue-950/35'
                        : 'border-[var(--ocean-border)] bg-[var(--ocean-surface)] hover:bg-[var(--tadbir-surface-hover)]'
                    }`}
                  >
                    <p className="text-[12.5px] font-bold text-[var(--ocean-ink)]">{tpl.titleFa}</p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)] line-clamp-2 mt-0.5">
                      {tpl.subtitleFa}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <OceanField label="توضیحات کوتاه" htmlFor="ws-desc">
            <OceanTextarea
              id="ws-desc"
              rows={3}
              value={wsDesc}
              onChange={(e) => setWsDesc(e.target.value)}
              placeholder="هدف و محدوده فعالیت این فضای کاری..."
            />
          </OceanField>
        </form>
      </OceanDialog>
    </div>
  );
};
