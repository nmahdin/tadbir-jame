import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, MailPlus, RefreshCw, Send, XCircle } from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import {
  FREE_PLAN_LIMITS,
  hasVerifiedPermission,
  toPersianDigits,
  validateOrganizationInvitation,
} from '../../core/logic/platformRules';
import type { OrganizationInvitation } from '../../core/types';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanFilterBar } from '../../shared/ocean-ui/OceanFilterBar';
import { OceanTable, type OceanColumn } from '../../shared/ocean-ui/OceanTable';
import { OceanConfirmDialog, OceanForbiddenState } from '../../shared/ocean-ui/OceanOverlays';

export const OrganizationInvitationsPage: React.FC = () => {
  const { organizationId } = useParams<{ organizationId: string }>();
  const {
    organizations,
    orgMembers,
    orgInvitations,
    roles,
    subscriptions,
    plans,
    runBackendAction,
  } = useTadbir();

  const org = useMemo(
    () => organizations.find((o) => o.id === organizationId) ?? null,
    [organizations, organizationId]
  );

  const [email, setEmail] = useState('');
  const [roleKey, setRoleKey] = useState('org_member');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<OrganizationInvitation | null>(null);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrganizationInvitation['status']>('all');
  const [roleFilter, setRoleFilter] = useState('all');

  const invitations = useMemo(
    () => (org ? orgInvitations.filter((i) => i.organizationId === org.id) : []),
    [org, orgInvitations]
  );

  const assignableRoles = useMemo(
    () => roles.filter((r) => r.scope === 'organization' && r.key !== 'org_owner'),
    [roles]
  );

  const filteredInvitations = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invitations.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (roleFilter !== 'all' && inv.roleTitle !== roleFilter) return false;
      if (!q) return true;
      return (
        inv.email.toLowerCase().includes(q) ||
        inv.invitedByName.toLowerCase().includes(q) ||
        inv.roleTitle.toLowerCase().includes(q)
      );
    });
  }, [invitations, query, statusFilter, roleFilter]);

  if (!org) {
    return (
      <PageSurface>
        <OceanForbiddenState title="سازمان در دسترس نیست" />
      </PageSurface>
    );
  }

  const canInvite = hasVerifiedPermission(
    org.myPermissions,
    'organization',
    'organization.invitations.manage'
  );

  if (!canInvite) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به مدیریت دعوت‌نامه‌ها مجاز نیست"
          permissionKey="organization.invitations.manage"
        />
      </PageSurface>
    );
  }

  const members = orgMembers.filter((m) => m.organizationId === org.id);
  const orgSub = subscriptions.find((s) => s.ownerType === 'organization' && s.ownerId === org.id);
  const planSpec = plans.find((p) => p.code === orgSub?.planCode);
  const memberLimit = planSpec?.limits.members ?? FREE_PLAN_LIMITS.organization.members;

  const handleSendInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateOrganizationInvitation({
      email,
      canInvite,
      members,
      invitations,
      memberLimit,
    });
    if (!check.valid) {
      setValidationError(check.message ?? 'اطلاعات دعوت‌نامه معتبر نیست.');
      return;
    }
    setValidationError(null);
    await runBackendAction({
      method: 'POST',
      endpoint: `/api/v1/organizations/${org.id}/invitations`,
      body: { email: email.trim().toLowerCase(), roleKey },
      operationLabelFa: `ارسال دعوت‌نامه برای ${email.trim()}`,
    });
    setEmail('');
  };

  const columns: OceanColumn<OrganizationInvitation>[] = [
    {
      key: 'email',
      header: 'ایمیل دعوت‌شده',
      render: (row) => (
        <div className="min-w-0">
          <p dir="ltr" className="font-mono text-[12.5px] font-medium text-[var(--tadbir-text-primary)] text-right">
            {row.email}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">دعوت‌کننده: {row.invitedByName}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'نقش پیشنهادی',
      render: (row) => <span className="text-[var(--tadbir-text-secondary)]">{row.roleTitle}</span>,
    },
    {
      key: 'status',
      header: 'وضعیت',
      render: (row) => {
        if (row.status === 'pending') return <OceanStatusBadge tone="warning" label="در انتظار پاسخ" />;
        if (row.status === 'accepted') return <OceanStatusBadge tone="success" label="پذیرفته‌شده" />;
        if (row.status === 'expired') return <OceanStatusBadge tone="neutral" label="منقضی‌شده" />;
        return <OceanStatusBadge tone="danger" label="لغوشده" />;
      },
    },
    {
      key: 'dates',
      header: 'ارسال / انقضا',
      render: (row) => (
        <div className="text-[12px] text-[var(--tadbir-text-muted)]">
          <p>ارسال: {row.sentAtJalali}</p>
          <p>انقضا: {row.expiresAtJalali}</p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'اقدامات',
      align: 'end',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          {(row.status === 'pending' || row.status === 'expired') && (
            <OceanButton
              variant="secondary"
              size="xs"
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() =>
                runBackendAction({
                  method: 'POST',
                  endpoint: `/api/v1/organizations/${org.id}/invitations/${row.id}/resend`,
                  operationLabelFa: `ارسال مجدد دعوت‌نامه ${row.email}`,
                })
              }
            >
              ارسال مجدد
            </OceanButton>
          )}
          {row.status === 'pending' && (
            <OceanButton
              variant="ghost"
              size="xs"
              icon={<XCircle className="w-3.5 h-3.5 text-[var(--tadbir-error-fg)]" />}
              onClick={() => setRevokeTarget(row)}
            >
              لغو
            </OceanButton>
          )}
        </div>
      ),
    },
  ];

  const activeCount = members.filter((m) => m.status === 'active').length;
  const pendingCount = invitations.filter((i) => i.status === 'pending').length;
  const activeFilterCount = (statusFilter !== 'all' ? 1 : 0) + (roleFilter !== 'all' ? 1 : 0);

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow={`مدیریت سازمان · ${org.name}`}
        title="دعوت‌نامه‌های عضویت"
        subtitle={`ظرفیت اعضای طرح فعلی: ${toPersianDigits(activeCount)} عضو فعال و ${toPersianDigits(pendingCount)} دعوت در انتظار از سقف ${toPersianDigits(memberLimit)} نفر.`}
      />

      {/* Invitation Composer */}
      <OceanWidget className="space-y-4">
        <div className="flex items-center gap-2">
          <MailPlus className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          <h2 className="text-[15px] font-bold text-[var(--tadbir-text-primary)]">ارسال دعوت‌نامه جدید</h2>
        </div>

        <form onSubmit={handleSendInvitation} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-6">
            <OceanField label="نشانی ایمیل کاربر" htmlFor="invite-email" required>
              <OceanInput
                id="invite-email"
                dir="ltr"
                type="text"
                inputMode="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="colleague@company.ir"
              />
            </OceanField>
          </div>
          <div className="md:col-span-3">
            <OceanField label="نقش سازمانی" htmlFor="invite-role">
              <OceanSelect
                id="invite-role"
                value={roleKey}
                onChange={(e) => setRoleKey(e.target.value)}
                options={assignableRoles.map((r) => ({ value: r.key, label: r.title }))}
              />
            </OceanField>
          </div>
          <div className="md:col-span-3">
            <OceanButton
              type="submit"
              variant="primary"
              icon={<Send className="w-4 h-4" />}
              className="w-full"
            >
              ارسال دعوت‌نامه
            </OceanButton>
          </div>
        </form>

        {validationError && (
          <div
            role="alert"
            className="rounded-[12px] border border-[var(--tadbir-error-border)] bg-[var(--tadbir-error-bg)] px-3.5 py-2.5 text-[12.5px] text-[var(--tadbir-error-fg)]"
          >
            {validationError}
          </div>
        )}
      </OceanWidget>

      <OceanFilterBar
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="جستجو بر اساس ایمیل یا نام دعوت‌کننده..."
        activeFilterCount={activeFilterCount}
        onResetFilters={() => {
          setStatusFilter('all');
          setRoleFilter('all');
        }}
        filterColumns={2}
      >
        <OceanField label="وضعیت دعوت‌نامه">
          <OceanSelect
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | OrganizationInvitation['status'])
            }
            options={[
              { value: 'all', label: 'همه وضعیت‌ها' },
              { value: 'pending', label: 'در انتظار پاسخ' },
              { value: 'accepted', label: 'پذیرفته‌شده' },
              { value: 'expired', label: 'منقضی‌شده' },
              { value: 'revoked', label: 'لغوشده' },
            ]}
          />
        </OceanField>
        <OceanField label="نقش پیشنهادی">
          <OceanSelect
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            options={[
              { value: 'all', label: 'همه نقش‌ها' },
              ...assignableRoles.map((r) => ({ value: r.title, label: r.title })),
            ]}
          />
        </OceanField>
      </OceanFilterBar>

      <OceanTable
        data={filteredInvitations}
        columns={columns}
        keyExtractor={(row) => row.id}
        emptyTitle="دعوت‌نامه‌ای یافت نشد"
        emptyDescription="برای افزودن همکاران جدید به این سازمان، از فرم بالای صفحه دعوت‌نامه ارسال کنید."
      />

      <OceanConfirmDialog
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        onConfirm={() => {
          if (!revokeTarget) return;
          runBackendAction({
            method: 'DELETE',
            endpoint: `/api/v1/organizations/${org.id}/invitations/${revokeTarget.id}`,
            operationLabelFa: `لغو دعوت‌نامه ${revokeTarget.email}`,
          });
          setRevokeTarget(null);
        }}
        danger
        title="تأیید لغو دعوت‌نامه"
        message={
          revokeTarget
            ? `لینک دعوت ارسال‌شده به «${revokeTarget.email}» باطل خواهد شد و کاربر دیگر نمی‌تواند با این لینک عضو شود.`
            : ''
        }
        confirmLabel="لغو دعوت‌نامه"
      />
    </PageSurface>
  );
};

export const InvitationAcceptPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { orgInvitations, organizations, runBackendAction } = useTadbir();

  const matched = orgInvitations.find((i) => i.tokenPreview === token);
  const org = matched ? organizations.find((o) => o.id === matched.organizationId) : null;

  return (
    <PageSurface className="max-w-2xl mx-auto space-y-5">
      <PageHeader
        eyebrow="پذیرش دعوت‌نامه سازمانی"
        title="بررسی و تأیید دعوت به سازمان"
        subtitle="جزئیات دعوت‌نامه ارسالی را بررسی کرده و عضویت خود در سازمان را تأیید کنید."
      />

      {!matched ? (
        <OceanPanel className="space-y-2">
          <p className="text-[14px] font-semibold text-[var(--tadbir-text-primary)]">
            اطلاعات دعوت‌نامه یافت نشد یا منقضی شده است
          </p>
          <p className="text-[12.5px] text-[var(--tadbir-text-muted)]">
            از مدیر سازمان بخواهید لینک دعوت جدیدی برای شما ارسال کند.
          </p>
        </OceanPanel>
      ) : (
        <OceanWidget className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-bold text-[var(--tadbir-text-primary)]">
              دعوت به {org?.name ?? 'سازمان'}
            </h2>
            <OceanStatusBadge
              tone={matched.status === 'pending' ? 'warning' : 'neutral'}
              label={matched.status === 'pending' ? 'در انتظار پذیرش' : 'منقضی‌شده'}
            />
          </div>
          <div className="space-y-1.5 text-[13px] text-[var(--tadbir-text-secondary)]">
            <p>نشانی ایمیل دعوت‌شده: <span dir="ltr" className="font-mono">{matched.email}</span></p>
            <p>نقش پیشنهادی: {matched.roleTitle}</p>
            <p>تاریخ انقضا: {matched.expiresAtJalali}</p>
          </div>
          <div className="flex items-center gap-2 pt-2">
            <OceanButton
              variant="primary"
              size="sm"
              icon={<CheckCircle2 className="w-4 h-4" />}
              disabled={matched.status !== 'pending'}
              onClick={() =>
                runBackendAction({
                  method: 'POST',
                  endpoint: `/api/v1/invitations/${token}/accept`,
                  operationLabelFa: 'پذیرش دعوت‌نامه عضویت',
                })
              }
            >
              پذیرش عضویت در سازمان
            </OceanButton>
            <OceanButton variant="secondary" size="sm" onClick={() => navigate('/organizations')}>
              بازگشت به سازمان‌ها
            </OceanButton>
          </div>
        </OceanWidget>
      )}
    </PageSurface>
  );
};
