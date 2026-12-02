import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CreditCard, Layers, Plus, Users } from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { toPersianDigits } from '../../core/logic/platformRules';
import type { Organization } from '../../core/types';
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
import { OceanFilterBar } from '../../shared/ocean-ui/OceanFilterBar';
import { OceanTable, type OceanColumn } from '../../shared/ocean-ui/OceanTable';
import { OceanDialog } from '../../shared/ocean-ui/OceanOverlays';

function orgStatusBadge(status: Organization['status']) {
  if (status === 'active') return <OceanStatusBadge tone="success" label="فعال" />;
  if (status === 'pending_review') return <OceanStatusBadge tone="warning" label="در انتظار بررسی" />;
  return <OceanStatusBadge tone="danger" label="تعلیق‌شده" />;
}

export const OrganizationsListPage: React.FC<{ initialOpenCreate?: boolean }> = ({
  initialOpenCreate = false,
}) => {
  const navigate = useNavigate();
  const { organizations, switchEnvironment, createOrganization } = useTadbir();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Organization['status']>('all');
  const [planFilter, setPlanFilter] = useState('all');

  const [createOpen, setCreateOpen] = useState(initialOpenCreate);
  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [orgDesc, setOrgDesc] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const planNames = useMemo(
    () => Array.from(new Set(organizations.map((o) => o.subscriptionPlanName))),
    [organizations]
  );

  const filteredOrgs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return organizations.filter((org) => {
      if (statusFilter !== 'all' && org.status !== statusFilter) return false;
      if (planFilter !== 'all' && org.subscriptionPlanName !== planFilter) return false;
      if (!q) return true;
      return (
        org.name.toLowerCase().includes(q) ||
        org.slug.toLowerCase().includes(q) ||
        org.subscriptionPlanName.toLowerCase().includes(q)
      );
    });
  }, [organizations, query, statusFilter, planFilter]);

  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) + (planFilter !== 'all' ? 1 : 0);

  const handleOpenOrg = (org: Organization) => {
    const res = switchEnvironment({
      targetShell: 'organization',
      targetOrganizationId: org.id,
    });
    if (res.allowed) {
      navigate(res.redirectPath);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const result = createOrganization({
      name: orgName,
      slug: orgSlug,
      description: orgDesc,
    });
    setSubmitting(false);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    setFormError(null);
    setCreateOpen(false);
    setOrgName('');
    setOrgSlug('');
    setOrgDesc('');
    if (result.createdId) {
      navigate(`/organizations/${result.createdId}`);
    }
  };

  const columns: OceanColumn<Organization>[] = [
    {
      key: 'name',
      header: 'نام سازمان',
      render: (row) => (
        <div className="min-w-0">
          <p className="font-semibold text-[var(--tadbir-text-primary)]">{row.name}</p>
          <p dir="ltr" className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)] text-right">
            /{row.slug}
          </p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'نقش من در سازمان',
      render: (row) => <span className="text-[var(--tadbir-text-secondary)]">{row.myRoleTitle}</span>,
    },
    {
      key: 'counts',
      header: 'اعضا و فضاهای کاری',
      render: (row) => (
        <div className="flex items-center gap-3 text-[12px] text-[var(--tadbir-text-secondary)] tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
            {toPersianDigits(row.memberCount)} عضو
          </span>
          <span className="inline-flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
            {toPersianDigits(row.workspaceCount)} فضا
          </span>
        </div>
      ),
    },
    {
      key: 'plan',
      header: 'اشتراک سازمان',
      render: (row) => (
        <div className="flex items-center gap-1.5 text-[12.5px]">
          <CreditCard className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)] shrink-0" />
          <span>{row.subscriptionPlanName}</span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'وضعیت',
      render: (row) => orgStatusBadge(row.status),
    },
    {
      key: 'actions',
      header: 'ورود به مدیریت',
      align: 'end',
      render: (row) => (
        <OceanButton
          variant="secondary"
          size="xs"
          icon={<ArrowLeft className="w-3.5 h-3.5" />}
          onClick={(e) => {
            e.stopPropagation();
            handleOpenOrg(row);
          }}
        >
          مدیریت سازمان
        </OceanButton>
      ),
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="محیط مدیریت سازمان"
        title="سازمان‌های من"
        subtitle="هر سازمان مالک مستقل اشتراک، سهمیه‌ها، اعضا و فضاهای کاری خود است."
        actions={
          <OceanButton
            variant="primary"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setCreateOpen(true)}
          >
            ایجاد سازمان جدید
          </OceanButton>
        }
      />

      <OceanFilterBar
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="جستجو بر اساس نام، شناسه یا اشتراک سازمان..."
        activeFilterCount={activeFilterCount}
        onResetFilters={() => {
          setStatusFilter('all');
          setPlanFilter('all');
        }}
        filterColumns={2}
      >
        <OceanField label="وضعیت سازمان">
          <OceanSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | Organization['status'])}
            options={[
              { value: 'all', label: 'همه وضعیت‌ها' },
              { value: 'active', label: 'فعال' },
              { value: 'pending_review', label: 'در انتظار بررسی' },
              { value: 'suspended', label: 'تعلیق‌شده' },
            ]}
          />
        </OceanField>
        <OceanField label="طرح اشتراک">
          <OceanSelect
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            options={[
              { value: 'all', label: 'همه طرح‌ها' },
              ...planNames.map((name) => ({ value: name, label: name })),
            ]}
          />
        </OceanField>
      </OceanFilterBar>

      <OceanTable
        data={filteredOrgs}
        columns={columns}
        keyExtractor={(row) => row.id}
        onRowClick={handleOpenOrg}
        emptyTitle="سازمانی یافت نشد"
        emptyDescription="معیار جستجو یا فیلترها را تغییر دهید یا یک سازمان جدید ایجاد کنید."
      />

      <OceanDialog
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          if (initialOpenCreate) navigate('/organizations');
        }}
        title="ایجاد سازمان جدید"
        description="سازمان جدید به‌صورت پیش‌فرض با طرح رایگان سازمانی ایجاد می‌شود."
        footer={
          <>
            <OceanButton
              variant="secondary"
              size="sm"
              onClick={() => {
                setCreateOpen(false);
                if (initialOpenCreate) navigate('/organizations');
              }}
            >
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              size="sm"
              type="submit"
              form="create-org-form"
              disabled={submitting}
            >
              {submitting ? 'در حال ثبت...' : 'ایجاد سازمان'}
            </OceanButton>
          </>
        }
      >
        <form id="create-org-form" onSubmit={handleCreateSubmit} className="space-y-4">
          <OceanField label="نام سازمان" htmlFor="org-name" required>
            <OceanInput
              id="org-name"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="مثلاً: گروه مهندسی آرمان"
            />
          </OceanField>

          <OceanField
            label="شناسه یکتای آدرس"
            htmlFor="org-slug"
            required
            hint="فقط حروف کوچک انگلیسی، اعداد و خط تیره (مثال: arman-engineering)"
          >
            <OceanInput
              id="org-slug"
              dir="ltr"
              value={orgSlug}
              onChange={(e) => setOrgSlug(e.target.value)}
              placeholder="arman-engineering"
            />
          </OceanField>

          <OceanField label="توضیحات کوتاه سازمان" htmlFor="org-desc">
            <OceanTextarea
              id="org-desc"
              rows={3}
              value={orgDesc}
              onChange={(e) => setOrgDesc(e.target.value)}
              placeholder="حوزه فعالیت و هدف ایجاد این سازمان..."
            />
          </OceanField>

          {formError && (
            <p className="text-[12px] text-[var(--tadbir-error-fg)] bg-[var(--tadbir-error-bg)] px-3 py-2 rounded-[10px]">
              {formError}
            </p>
          )}
        </form>
      </OceanDialog>
    </PageSurface>
  );
};
