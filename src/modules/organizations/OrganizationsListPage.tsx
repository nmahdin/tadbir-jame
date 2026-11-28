import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2, CreditCard, Layers, Plus, Users } from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { toPersianDigits } from '../../core/logic/platformRules';
import type { Organization } from '../../core/types';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanStatusBadge,
  OceanTextarea,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanBackendNotice, OceanDialog } from '../../shared/ocean-ui/OceanOverlays';
import { OceanColumn, OceanDataTable } from '../../shared/ocean-ui/OceanDataTable';

function orgStatusBadge(status: Organization['status']) {
  if (status === 'active') return <OceanStatusBadge tone="success" label="فعال" />;
  if (status === 'pending_review') return <OceanStatusBadge tone="warning" label="در انتظار بررسی" />;
  return <OceanStatusBadge tone="danger" label="تعلیق‌شده" />;
}

export const OrganizationsListPage: React.FC<{ initialOpenCreate?: boolean }> = ({
  initialOpenCreate = false,
}) => {
  const navigate = useNavigate();
  const { organizations, isBackendConnected, switchEnvironment, createOrganization } = useTadbir();

  const [createOpen, setCreateOpen] = useState(initialOpenCreate);
  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [orgDesc, setOrgDesc] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
      id: 'name',
      label: 'نام سازمان',
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div className="min-w-0">
          <p className="font-semibold text-[var(--ocean-ink)]">{row.name}</p>
          <p dir="ltr" className="text-[11.5px] font-mono text-[var(--ocean-ink-muted)] text-right">
            /{row.slug}
          </p>
        </div>
      ),
    },
    {
      id: 'role',
      label: 'نقش من در سازمان',
      groupValue: (row) => row.myRoleTitle,
      render: (row) => <span className="text-[var(--ocean-ink-secondary)]">{row.myRoleTitle}</span>,
    },
    {
      id: 'counts',
      label: 'اعضا و فضاهای کاری',
      hideInSimple: true,
      render: (row) => (
        <div className="flex items-center gap-3 text-[12px] text-[var(--ocean-ink-secondary)] tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-[var(--ocean-primary)]" />
            {toPersianDigits(row.memberCount)} عضو
          </span>
          <span className="inline-flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-[var(--ocean-primary)]" />
            {toPersianDigits(row.workspaceCount)} فضا
          </span>
        </div>
      ),
    },
    {
      id: 'plan',
      label: 'اشتراک سازمان',
      groupValue: (row) => row.subscriptionPlanName,
      render: (row) => (
        <div className="flex items-center gap-1.5 text-[12.5px]">
          <CreditCard className="w-3.5 h-3.5 text-[var(--ocean-primary)] shrink-0" />
          <span>{row.subscriptionPlanName}</span>
        </div>
      ),
    },
    {
      id: 'status',
      label: 'وضعیت',
      groupValue: (row) => (row.status === 'active' ? 'فعال' : 'غیرفعال'),
      render: (row) => orgStatusBadge(row.status),
    },
    {
      id: 'actions',
      label: 'ورود به مدیریت',
      align: 'left',
      render: (row) => (
        <OceanButton
          variant="secondary"
          size="sm"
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
        title="سازمان‌های مجاز من"
        subtitle="هر سازمان یک مالک مستقل برای اشتراک، سهمیه‌ها، اعضا و فضاهای کاری است و داده‌های آن با حساب شخصی یا سازمان‌های دیگر ترکیب نمی‌شود."
        actions={
          <OceanButton
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setCreateOpen(true)}
          >
            ایجاد سازمان جدید
          </OceanButton>
        }
      />

      {!isBackendConnected && <OceanBackendNotice endpoint="GET /api/v1/organizations" compact />}

      <OceanPanel className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12.5px]">
        <div className="flex items-start gap-2.5">
          <Building2 className="w-4 h-4 text-[var(--ocean-primary)] shrink-0 mt-0.5" />
          <p className="text-[var(--ocean-ink-secondary)] leading-relaxed">
            فقط سازمان‌هایی که عضویت فعال شما توسط سرور در آن‌ها تأیید شده نمایش داده می‌شوند. با ورود به هر سازمان، حافظه موقت محیط قبلی به‌طور خودکار پاکسازی می‌شود.
          </p>
        </div>
      </OceanPanel>

      <OceanDataTable
        tableId="organizations-list"
        rows={organizations}
        columns={columns}
        searchPlaceholder="جستجو بر اساس نام یا شناسه سازمان..."
        searchPredicate={(row, q) =>
          row.name.toLowerCase().includes(q) ||
          row.slug.toLowerCase().includes(q) ||
          row.subscriptionPlanName.toLowerCase().includes(q)
        }
        onRowClick={handleOpenOrg}
        emptyTitle="سازمانی یافت نشد"
        emptyDescription="شما هنوز عضو هیچ سازمانی نیستید یا معیار جستجو نتیجه‌ای نداشت."
      />

      <OceanDialog
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          if (initialOpenCreate) navigate('/organizations');
        }}
        title="ایجاد سازمان جدید"
        description="سازمان جدید به‌صورت پیش‌فرض با طرح رایگان سازمانی (۱ فضای کاری، ۳ عضو، ۵ پروژه فعال و ۱۰۰ مگابایت فضا) توسط سرور ایجاد می‌شود."
        footer={
          <>
            <OceanButton
              variant="secondary"
              onClick={() => {
                setCreateOpen(false);
                if (initialOpenCreate) navigate('/organizations');
              }}
            >
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              type="submit"
              form="create-org-form"
              disabled={submitting}
            >
              {submitting ? 'در حال ارسال به سرور...' : 'ارسال درخواست ایجاد سازمان'}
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
            label="شناسه یکتا (Slug)"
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
            <p className="text-[12px] text-[#A92B3A] dark:text-rose-300 bg-[#FCEEEF] dark:bg-rose-950/40 px-3 py-2 rounded-[10px]">
              {formError}
            </p>
          )}
        </form>
      </OceanDialog>
    </PageSurface>
  );
};
