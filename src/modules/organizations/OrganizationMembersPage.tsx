import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MailPlus, ShieldAlert, Trash2, UserCheck } from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import {
  canRemoveOrganizationMember,
  hasVerifiedPermission,
  toPersianDigits,
} from '../../core/logic/platformRules';
import type { OrganizationMember } from '../../core/types';
import {
  OceanButton,
  OceanField,
  OceanPanel,
  OceanSelect,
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

export const OrganizationMembersPage: React.FC = () => {
  const { organizationId } = useParams<{ organizationId: string }>();
  const navigate = useNavigate();
  const { organizations, orgMembers, roles, isBackendConnected, runBackendAction } = useTadbir();

  const org = useMemo(
    () => organizations.find((o) => o.id === organizationId) ?? null,
    [organizations, organizationId]
  );

  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedMember, setSelectedMember] = useState<OrganizationMember | null>(null);
  const [pendingRoleKey, setPendingRoleKey] = useState('');
  const [removeTarget, setRemoveTarget] = useState<OrganizationMember | null>(null);

  if (!org) {
    return (
      <PageSurface>
        <OceanForbiddenState title="سازمان در دسترس نیست" />
      </PageSurface>
    );
  }

  const canView = hasVerifiedPermission(org.myPermissions, 'organization', 'organization.members.view');
  const canManage = hasVerifiedPermission(org.myPermissions, 'organization', 'organization.members.manage');
  const canInvite = hasVerifiedPermission(org.myPermissions, 'organization', 'organization.invitations.manage');

  if (!canView) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به فهرست اعضای سازمان مجاز نیست"
          permissionKey="organization.members.view"
        />
      </PageSurface>
    );
  }

  const allOrgMembers = orgMembers.filter((m) => m.organizationId === org.id);
  const orgScopedRoles = roles.filter((r) => r.scope === 'organization');

  const filteredMembers = allOrgMembers.filter((m) => {
    if (roleFilter !== 'all' && m.roleKey !== roleFilter) return false;
    if (statusFilter !== 'all' && m.status !== statusFilter) return false;
    return true;
  });

  const openMemberDrawer = (member: OrganizationMember) => {
    setSelectedMember(member);
    setPendingRoleKey(member.roleKey);
  };

  const selectedRemoveGuard = selectedMember
    ? canRemoveOrganizationMember(selectedMember, allOrgMembers)
    : { allowed: true };

  const handleUpdateRole = async () => {
    if (!selectedMember) return;
    await runBackendAction({
      method: 'PATCH',
      endpoint: `/api/v1/organizations/${org.id}/members/${selectedMember.id}/role`,
      body: { roleKey: pendingRoleKey },
      operationLabelFa: `تغییر نقش ${selectedMember.fullName}`,
    });
  };

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    await runBackendAction({
      method: 'DELETE',
      endpoint: `/api/v1/organizations/${org.id}/members/${removeTarget.id}`,
      operationLabelFa: `حذف عضویت ${removeTarget.fullName}`,
    });
    setRemoveTarget(null);
    setSelectedMember(null);
  };

  const columns: OceanColumn<OrganizationMember>[] = [
    {
      id: 'member',
      label: 'نام و ایمیل عضو',
      sortable: true,
      sortValue: (row) => row.fullName,
      render: (row) => (
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[var(--ocean-ink)]">{row.fullName}</span>
            {row.isOwner && <OceanStatusBadge tone="info" label="مالک" />}
          </div>
          <p dir="ltr" className="text-[11.5px] font-mono text-[var(--ocean-ink-muted)] text-right">
            {row.email}
          </p>
        </div>
      ),
    },
    {
      id: 'role',
      label: 'نقش سازمانی',
      sortable: true,
      sortValue: (row) => row.roleTitle,
      groupValue: (row) => row.roleTitle,
      render: (row) => <span>{row.roleTitle}</span>,
    },
    {
      id: 'workspaces',
      label: 'فضاهای کاری مجاز',
      hideInSimple: true,
      render: (row) => <span className="tabular-nums">{toPersianDigits(row.workspaceCount)} فضا</span>,
    },
    {
      id: 'status',
      label: 'وضعیت عضویت',
      groupValue: (row) => (row.status === 'active' ? 'فعال' : 'تعلیق‌شده'),
      render: (row) =>
        row.status === 'active' ? (
          <OceanStatusBadge tone="success" label="فعال" />
        ) : (
          <OceanStatusBadge tone="warning" label="تعلیق‌شده" />
        ),
    },
    {
      id: 'joined',
      label: 'تاریخ عضویت',
      hideInSimple: true,
      sortable: true,
      sortValue: (row) => row.joinedAtJalali,
      render: (row) => <span className="text-[12px] text-[var(--ocean-ink-muted)]">{row.joinedAtJalali}</span>,
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow={`مدیریت سازمان · ${org.name}`}
        title="اعضای سازمان"
        subtitle="عضویت در سازمان با دسترسی به فضاهای کاری متفاوت است؛ هر عضو پس از عضویت در سازمان می‌تواند به یک یا چند فضای کاری مشخص اضافه شود."
        actions={
          canInvite ? (
            <OceanButton
              variant="primary"
              icon={<MailPlus className="w-4 h-4" />}
              onClick={() => navigate(`/organizations/${org.id}/invitations`)}
            >
              ارسال دعوت‌نامه جدید
            </OceanButton>
          ) : undefined
        }
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint={`GET /api/v1/organizations/${org.id}/members`} compact />
      )}

      <OceanDataTable
        tableId={`org-members-${org.id}`}
        rows={filteredMembers}
        columns={columns}
        searchPlaceholder="جستجوی نام، ایمیل یا نقش..."
        searchPredicate={(row, q) =>
          row.fullName.toLowerCase().includes(q) ||
          row.email.toLowerCase().includes(q) ||
          row.roleTitle.toLowerCase().includes(q)
        }
        onRowClick={openMemberDrawer}
        filters={
          <>
            <OceanSelect
              aria-label="فیلتر نقش سازمانی"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              fullWidth={false}
              className="h-9 min-w-[140px]"
              options={[
                { value: 'all', label: 'همه نقش‌ها' },
                ...orgScopedRoles.map((r) => ({ value: r.key, label: r.title })),
              ]}
            />
            <OceanSelect
              aria-label="فیلتر وضعیت عضویت"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              fullWidth={false}
              className="h-9 min-w-[125px]"
              options={[
                { value: 'all', label: 'همه وضعیت‌ها' },
                { value: 'active', label: 'فعال' },
                { value: 'suspended', label: 'تعلیق‌شده' },
              ]}
            />
          </>
        }
      />

      {/* Member Detail & Role Management Drawer */}
      <OceanDrawer
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        title={selectedMember?.fullName ?? ''}
        subtitle={selectedMember?.email}
        footer={
          selectedMember && canManage ? (
            <>
              <OceanButton variant="secondary" onClick={() => setSelectedMember(null)}>
                بستن
              </OceanButton>
              <OceanButton
                variant="primary"
                icon={<UserCheck className="w-4 h-4" />}
                disabled={pendingRoleKey === selectedMember.roleKey || selectedMember.isOwner}
                onClick={handleUpdateRole}
              >
                ثبت تغییر نقش
              </OceanButton>
            </>
          ) : undefined
        }
      >
        {selectedMember && (
          <div className="space-y-4">
            <OceanPanel className="space-y-2 text-[12.5px]">
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">وضعیت عضویت</span>
                <OceanStatusBadge
                  tone={selectedMember.status === 'active' ? 'success' : 'warning'}
                  label={selectedMember.status === 'active' ? 'فعال' : 'تعلیق‌شده'}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">تاریخ عضویت</span>
                <span className="text-[var(--ocean-ink)]">{selectedMember.joinedAtJalali}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">آخرین فعالیت</span>
                <span className="text-[var(--ocean-ink)]">{selectedMember.lastActiveJalali}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">تعداد فضاهای کاری</span>
                <span className="tabular-nums text-[var(--ocean-ink)]">
                  {toPersianDigits(selectedMember.workspaceCount)} فضای کاری
                </span>
              </div>
            </OceanPanel>

            <OceanField
              label="نقش سازمانی عضو"
              htmlFor="member-role-select"
              hint={
                selectedMember.isOwner
                  ? 'تغییر نقش مالک تنها از طریق فرآیند انتقال مالکیت مجاز است.'
                  : 'اعمال نقش جدید پس از تأیید سرور بک‌اند انجام می‌شود.'
              }
            >
              <OceanSelect
                id="member-role-select"
                value={pendingRoleKey}
                disabled={!canManage || selectedMember.isOwner}
                onChange={(e) => setPendingRoleKey(e.target.value)}
                options={orgScopedRoles.map((r) => ({
                  value: r.key,
                  label: r.title,
                  disabled: r.key === 'org_owner' && !selectedMember.isOwner,
                }))}
              />
            </OceanField>

            {canManage && (
              <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-2.5">
                <p className="text-[12.5px] font-semibold text-[var(--ocean-ink)]">
                  لغو عضویت در سازمان
                </p>
                {!selectedRemoveGuard.allowed ? (
                  <div className="rounded-[12px] border border-[#F2D9AE] dark:border-amber-800/50 bg-[#FDF5E7] dark:bg-amber-950/30 p-3 flex items-start gap-2 text-[12px] text-[#9A5809] dark:text-amber-200">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{selectedRemoveGuard.reason}</span>
                  </div>
                ) : (
                  <OceanButton
                    variant="danger"
                    size="sm"
                    icon={<Trash2 className="w-3.5 h-3.5" />}
                    onClick={() => setRemoveTarget(selectedMember)}
                  >
                    حذف عضو از سازمان
                  </OceanButton>
                )}
              </div>
            )}
          </div>
        )}
      </OceanDrawer>

      <OceanConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleConfirmRemove}
        danger
        title="تأیید حذف عضو از سازمان"
        message={
          removeTarget
            ? `آیا از حذف عضویت «${removeTarget.fullName}» از سازمان «${org.name}» اطمینان دارید؟ دسترسی این کاربر به تمام فضاهای کاری این سازمان بلافاصله قطع می‌شود.`
            : ''
        }
        confirmLabel="حذف عضو"
      />
    </PageSurface>
  );
};
