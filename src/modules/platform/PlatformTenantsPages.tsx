import React, { useState } from 'react';
import { ShieldAlert, ShieldCheck, UserX } from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { hasVerifiedPermission, toPersianDigits } from '../../core/logic/platformRules';
import type { Organization } from '../../core/types';
import {
  OceanButton,
  OceanPanel,
  OceanStatusBadge,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import {
  OceanBackendNotice,
  OceanConfirmDialog,
  OceanDrawer,
  OceanForbiddenState,
} from '../../shared/ocean-ui/OceanOverlays';
import { OceanColumn, OceanDataTable } from '../../shared/ocean-ui/OceanDataTable';

/* ==================== Platform Users Administration ==================== */

export const PlatformUsersPage: React.FC = () => {
  const { user, platformUsers, isBackendConnected, runBackendAction } = useTadbir();

  const canView =
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.users.view') ||
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.users.manage');
  const canManage = hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.users.manage');

  type PlatformUserRow = (typeof platformUsers)[number];
  const [selectedUser, setSelectedUser] = useState<PlatformUserRow | null>(null);
  const [confirmSuspend, setConfirmSuspend] = useState<PlatformUserRow | null>(null);

  if (!canView) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به مدیریت کاربران پلتفرم مجاز نیست"
          permissionKey="platform.users.view"
        />
      </PageSurface>
    );
  }

  const columns: OceanColumn<PlatformUserRow>[] = [
    {
      id: 'name',
      label: 'کاربر',
      sortable: true,
      sortValue: (row) => row.fullName,
      render: (row) => (
        <div>
          <p className="font-semibold text-[var(--ocean-ink)]">{row.fullName}</p>
          <p dir="ltr" className="text-[11.5px] font-mono text-[var(--ocean-ink-muted)] text-right">
            {row.email}
          </p>
        </div>
      ),
    },
    {
      id: 'personalPlan',
      label: 'اشتراک شخصی',
      groupValue: (row) => row.personalPlan,
      render: (row) => <span className="text-[12.5px]">{row.personalPlan}</span>,
    },
    {
      id: 'mfa',
      label: 'MFA',
      groupValue: (row) => (row.mfaEnabled ? 'فعال' : 'غیرفعال'),
      render: (row) =>
        row.mfaEnabled ? (
          <OceanStatusBadge tone="success" label="فعال" />
        ) : (
          <OceanStatusBadge tone="warning" label="غیرفعال" />
        ),
    },
    {
      id: 'orgs',
      label: 'عضویت سازمانی',
      hideInSimple: true,
      render: (row) => <span className="tabular-nums">{toPersianDigits(row.organizationsCount)} سازمان</span>,
    },
    {
      id: 'status',
      label: 'وضعیت حساب',
      groupValue: (row) => (row.status === 'active' ? 'فعال' : 'تعلیق‌شده'),
      render: (row) =>
        row.status === 'active' ? (
          <OceanStatusBadge tone="success" label="فعال" />
        ) : (
          <OceanStatusBadge tone="danger" label="تعلیق‌شده" />
        ),
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · کاربران"
        title="کاربران پلتفرم OceanHub"
        subtitle="پایش وضعیت حساب‌های کاربری، احراز هویت دومرحله‌ای (MFA) و اعمال اقدامات مدیریتی مجاز در سطح پلتفرم."
      />

      {!isBackendConnected && <OceanBackendNotice endpoint="GET /api/v1/platform/users" compact />}

      <OceanDataTable
        tableId="platform-users"
        rows={platformUsers}
        columns={columns}
        searchPlaceholder="جستجوی نام، ایمیل یا طرح اشتراک..."
        searchPredicate={(row, q) =>
          row.fullName.toLowerCase().includes(q) ||
          row.email.toLowerCase().includes(q) ||
          row.personalPlan.toLowerCase().includes(q)
        }
        onRowClick={(row) => setSelectedUser(row)}
      />

      <OceanDrawer
        open={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        title={selectedUser?.fullName ?? ''}
        subtitle={selectedUser?.email}
      >
        {selectedUser && (
          <div className="space-y-4 text-[13px]">
            <OceanPanel className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">اشتراک شخصی</span>
                <strong className="text-[var(--ocean-ink)]">{selectedUser.personalPlan}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">وضعیت MFA</span>
                <OceanStatusBadge
                  tone={selectedUser.mfaEnabled ? 'success' : 'warning'}
                  label={selectedUser.mfaEnabled ? 'فعال' : 'غیرفعال'}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">آخرین ورود</span>
                <span>{selectedUser.lastLoginJalali}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">تعداد سازمان‌ها</span>
                <span className="tabular-nums">{toPersianDigits(selectedUser.organizationsCount)}</span>
              </div>
            </OceanPanel>

            {canManage && (
              <div className="flex flex-wrap gap-2 pt-2">
                <OceanButton
                  variant="secondary"
                  size="sm"
                  icon={<ShieldCheck className="w-3.5 h-3.5" />}
                  onClick={() =>
                    runBackendAction({
                      method: 'POST',
                      endpoint: `/api/v1/platform/users/${selectedUser.id}/revoke-sessions`,
                      operationLabelFa: `خاتمه همه نشست‌های ${selectedUser.fullName}`,
                    })
                  }
                >
                  خاتمه همه نشست‌ها
                </OceanButton>
                <OceanButton
                  variant="danger"
                  size="sm"
                  icon={<UserX className="w-3.5 h-3.5" />}
                  onClick={() => setConfirmSuspend(selectedUser)}
                >
                  {selectedUser.status === 'active' ? 'تعلیق حساب کاربری' : 'رفع تعلیق حساب'}
                </OceanButton>
              </div>
            )}
          </div>
        )}
      </OceanDrawer>

      <OceanConfirmDialog
        open={Boolean(confirmSuspend)}
        onClose={() => setConfirmSuspend(null)}
        onConfirm={() => {
          if (!confirmSuspend) return;
          runBackendAction({
            method: 'PATCH',
            endpoint: `/api/v1/platform/users/${confirmSuspend.id}/status`,
            body: { status: confirmSuspend.status === 'active' ? 'suspended' : 'active' },
            operationLabelFa: `تغییر وضعیت حساب ${confirmSuspend.fullName}`,
          });
        }}
        danger
        title="تأیید تغییر وضعیت حساب کاربری"
        message={
          confirmSuspend
            ? `تغییر وضعیت حساب «${confirmSuspend.fullName}» نیازمند ثبت در لاگ ممیزی پلتفرم و تأیید سرور است.`
            : ''
        }
        confirmLabel="ارسال به سرور"
      />
    </PageSurface>
  );
};

/* ==================== Platform Organizations Administration ==================== */

export const PlatformOrganizationsPage: React.FC = () => {
  const { user, organizations, subscriptions, isBackendConnected, runBackendAction } = useTadbir();

  const canView =
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.organizations.view') ||
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.organizations.manage');
  const canManage = hasVerifiedPermission(
    user.platformPermissions,
    'platform',
    'platform.organizations.manage'
  );

  const [selectedOrg, setSelectedOrg] = useState<Organization | null>(null);
  const [suspendOrg, setSuspendOrg] = useState<Organization | null>(null);

  if (!canView) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به مدیریت سازمان‌های پلتفرم مجاز نیست"
          permissionKey="platform.organizations.view"
        />
      </PageSurface>
    );
  }

  const columns: OceanColumn<Organization>[] = [
    {
      id: 'name',
      label: 'سازمان',
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div>
          <p className="font-semibold text-[var(--ocean-ink)]">{row.name}</p>
          <p dir="ltr" className="text-[11.5px] font-mono text-[var(--ocean-ink-muted)] text-right">
            /{row.slug}
          </p>
        </div>
      ),
    },
    {
      id: 'plan',
      label: 'اشتراک فعال',
      groupValue: (row) => row.subscriptionPlanName,
      render: (row) => <span>{row.subscriptionPlanName}</span>,
    },
    {
      id: 'stats',
      label: 'اعضا / فضاها',
      hideInSimple: true,
      render: (row) => (
        <span className="tabular-nums text-[12.5px]">
          {toPersianDigits(row.memberCount)} عضو · {toPersianDigits(row.workspaceCount)} فضا
        </span>
      ),
    },
    {
      id: 'created',
      label: 'تاریخ ایجاد',
      hideInSimple: true,
      render: (row) => <span className="text-[12px] text-[var(--ocean-ink-muted)]">{row.createdAtJalali}</span>,
    },
    {
      id: 'status',
      label: 'وضعیت',
      groupValue: (row) => (row.status === 'active' ? 'فعال' : 'تعلیق‌شده'),
      render: (row) =>
        row.status === 'active' ? (
          <OceanStatusBadge tone="success" label="فعال" />
        ) : (
          <OceanStatusBadge tone="danger" label="تعلیق‌شده" />
        ),
    },
  ];

  const selectedOrgSub = selectedOrg
    ? subscriptions.find((s) => s.ownerType === 'organization' && s.ownerId === selectedOrg.id)
    : null;

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · سازمان‌ها"
        title="مدیریت سازمان‌های پلتفرم"
        subtitle="پایش وضعیت سازمان‌ها، اشتراک‌های متصل و اعمال اقدامات نظارتی بدون تداخل با محیط عملیاتی داخلی سازمان."
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint="GET /api/v1/platform/organizations" compact />
      )}

      <OceanDataTable
        tableId="platform-organizations"
        rows={organizations}
        columns={columns}
        searchPlaceholder="جستجوی نام یا شناسه سازمان..."
        searchPredicate={(row, q) =>
          row.name.toLowerCase().includes(q) || row.slug.toLowerCase().includes(q)
        }
        onRowClick={(row) => setSelectedOrg(row)}
      />

      <OceanDrawer
        open={Boolean(selectedOrg)}
        onClose={() => setSelectedOrg(null)}
        title={selectedOrg?.name ?? ''}
        subtitle={selectedOrg ? `/${selectedOrg.slug} · ایجاد: ${selectedOrg.createdAtJalali}` : ''}
      >
        {selectedOrg && (
          <div className="space-y-4 text-[13px]">
            <OceanPanel className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">طرح اشتراک</span>
                <strong>{selectedOrgSub?.planName ?? selectedOrg.subscriptionPlanName}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">تعداد اعضا</span>
                <span className="tabular-nums">{toPersianDigits(selectedOrg.memberCount)} نفر</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">فضاهای کاری</span>
                <span className="tabular-nums">{toPersianDigits(selectedOrg.workspaceCount)} فضا</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">وضعیت سهمیه</span>
                <OceanStatusBadge
                  tone={selectedOrgSub?.isOverQuota ? 'danger' : 'success'}
                  label={selectedOrgSub?.isOverQuota ? 'عبور از سهمیه' : 'در محدوده مجاز'}
                />
              </div>
            </OceanPanel>

            {canManage && (
              <OceanButton
                variant="danger"
                size="sm"
                icon={<ShieldAlert className="w-3.5 h-3.5" />}
                onClick={() => setSuspendOrg(selectedOrg)}
              >
                تعلیق نظارتی سازمان
              </OceanButton>
            )}
          </div>
        )}
      </OceanDrawer>

      <OceanConfirmDialog
        open={Boolean(suspendOrg)}
        onClose={() => setSuspendOrg(null)}
        onConfirm={() => {
          if (!suspendOrg) return;
          runBackendAction({
            method: 'PATCH',
            endpoint: `/api/v1/platform/organizations/${suspendOrg.id}/status`,
            body: { status: 'suspended' },
            operationLabelFa: `تعلیق سازمان ${suspendOrg.name}`,
          });
        }}
        danger
        title="تأیید تعلیق نظارتی سازمان"
        message={
          suspendOrg
            ? `تعلیق سازمان «${suspendOrg.name}» دسترسی اعضا به محیط این سازمان را موقتاً مسدود می‌کند. این اقدام نیازمند تأیید سرور و احراز هویت مجدد (Step-Up) است.`
            : ''
        }
        confirmLabel="ارسال درخواست تعلیق"
      />
    </PageSurface>
  );
};
