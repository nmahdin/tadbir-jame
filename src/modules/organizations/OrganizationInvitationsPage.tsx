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
import {
  OceanBackendNotice,
  OceanConfirmDialog,
  OceanForbiddenState,
} from '../../shared/ocean-ui/OceanOverlays';
import { OceanColumn, OceanDataTable } from '../../shared/ocean-ui/OceanDataTable';

export const OrganizationInvitationsPage: React.FC = () => {
  const { organizationId } = useParams<{ organizationId: string }>();
  const {
    organizations,
    orgMembers,
    orgInvitations,
    roles,
    subscriptions,
    plans,
    isBackendConnected,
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
  const invitations = orgInvitations.filter((i) => i.organizationId === org.id);
  const orgSub = subscriptions.find((s) => s.ownerType === 'organization' && s.ownerId === org.id);
  const planSpec = plans.find((p) => p.code === orgSub?.planCode);
  const memberLimit = planSpec?.limits.members ?? FREE_PLAN_LIMITS.organization.members;
  const assignableRoles = roles.filter((r) => r.scope === 'organization' && r.key !== 'org_owner');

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
  };

  const columns: OceanColumn<OrganizationInvitation>[] = [
    {
      id: 'email',
      label: 'ایمیل دعوت‌شده',
      sortable: true,
      sortValue: (row) => row.email,
      render: (row) => (
        <div className="min-w-0">
          <p dir="ltr" className="font-mono text-[12.5px] font-medium text-[var(--ocean-ink)] text-right">
            {row.email}
          </p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">دعوت‌کننده: {row.invitedByName}</p>
        </div>
      ),
    },
    {
      id: 'role',
      label: 'نقش پیشنهادی',
      groupValue: (row) => row.roleTitle,
      render: (row) => <span>{row.roleTitle}</span>,
    },
    {
      id: 'status',
      label: 'وضعیت',
      groupValue: (row) => row.status,
      render: (row) => {
        if (row.status === 'pending') return <OceanStatusBadge tone="warning" label="در انتظار پاسخ" />;
        if (row.status === 'accepted') return <OceanStatusBadge tone="success" label="پذیرفته‌شده" />;
        if (row.status === 'expired') return <OceanStatusBadge tone="neutral" label="منقضی‌شده" />;
        return <OceanStatusBadge tone="danger" label="لغوشده" />;
      },
    },
    {
      id: 'dates',
      label: 'ارسال / انقضا',
      hideInSimple: true,
      render: (row) => (
        <div className="text-[12px] text-[var(--ocean-ink-muted)]">
          <p>ارسال: {row.sentAtJalali}</p>
          <p>انقضا: {row.expiresAtJalali}</p>
        </div>
      ),
    },
    {
      id: 'actions',
      label: 'اقدامات',
      align: 'left',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          {(row.status === 'pending' || row.status === 'expired') && (
            <OceanButton
              variant="secondary"
              size="sm"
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
              size="sm"
              icon={<XCircle className="w-3.5 h-3.5 text-[#C03546]" />}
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

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow={`مدیریت سازمان · ${org.name}`}
        title="دعوت‌نامه‌های عضویت"
        subtitle={`ظرفیت اعضای طرح فعلی: ${toPersianDigits(activeCount)} عضو فعال + ${toPersianDigits(pendingCount)} دعوت در انتظار از سقف ${toPersianDigits(memberLimit)} نفر.`}
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint={`POST /api/v1/organizations/${org.id}/invitations`} compact />
      )}

      {/* Invitation Composer */}
      <OceanWidget className="space-y-4">
        <div className="flex items-center gap-2">
          <MailPlus className="w-4 h-4 text-[var(--ocean-primary)]" />
          <h2 className="text-[15px] font-bold text-[var(--ocean-ink)]">ارسال دعوت‌نامه جدید</h2>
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
            className="rounded-[12px] border border-[#F2C6CB] dark:border-rose-800/50 bg-[#FCEEEF] dark:bg-rose-950/35 px-3.5 py-2.5 text-[12.5px] text-[#A92B3A] dark:text-rose-200"
          >
            {validationError}
          </div>
        )}
      </OceanWidget>

      <OceanDataTable
        tableId={`org-invitations-${org.id}`}
        rows={invitations}
        columns={columns}
        searchPlaceholder="جستجوی ایمیل دعوت‌شده..."
        searchPredicate={(row, q) => row.email.toLowerCase().includes(q)}
        emptyTitle="دعوت‌نامه‌ای ثبت نشده است"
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
  const { orgInvitations, organizations, isBackendConnected, runBackendAction } = useTadbir();

  const matched = orgInvitations.find((i) => i.tokenPreview === token);
  const org = matched ? organizations.find((o) => o.id === matched.organizationId) : null;

  return (
    <PageSurface className="max-w-2xl mx-auto space-y-5">
      <PageHeader
        eyebrow="پذیرش دعوت‌نامه سازمانی"
        title="بررسی و تأیید دعوت به سازمان"
        subtitle="اعتبارسنجی نهایی توکن دعوت‌نامه و ثبت عضویت منحصراً توسط سرور بک‌اند انجام می‌شود."
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint={`POST /api/v1/invitations/${token ?? ':token'}/accept`} compact />
      )}

      {!matched ? (
        <OceanPanel className="space-y-2">
          <p className="text-[14px] font-semibold text-[var(--ocean-ink)]">
            اطلاعات دعوت‌نامه در داده‌های مرجع محلی یافت نشد
          </p>
          <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">
            شناسه توکن: <code dir="ltr" className="font-mono">{token}</code>. در محیط متصل به سرور، اعتبار توکن بررسی و وضعیت منقضی یا معتبر بودن نمایش داده می‌شود.
          </p>
        </OceanPanel>
      ) : (
        <OceanWidget className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-bold text-[var(--ocean-ink)]">
              دعوت به {org?.name ?? 'سازمان'}
            </h2>
            <OceanStatusBadge
              tone={matched.status === 'pending' ? 'warning' : 'neutral'}
              label={matched.status === 'pending' ? 'در انتظار پذیرش' : 'منقضی‌شده'}
            />
          </div>
          <div className="space-y-1.5 text-[13px] text-[var(--ocean-ink-secondary)]">
            <p>نشانی ایمیل دعوت‌شده: <span dir="ltr" className="font-mono">{matched.email}</span></p>
            <p>نقش پیشنهادی: {matched.roleTitle}</p>
            <p>تاریخ انقضا: {matched.expiresAtJalali}</p>
          </div>
          <div className="flex items-center gap-2 pt-2">
            <OceanButton
              variant="primary"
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
            <OceanButton variant="secondary" onClick={() => navigate('/organizations')}>
              بازگشت به سازمان‌ها
            </OceanButton>
          </div>
        </OceanWidget>
      )}
    </PageSurface>
  );
};
