import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MailPlus, ShieldAlert, Trash2, UserCheck, Users } from 'lucide-react';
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
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanFilterBar } from '../../shared/ocean-ui/OceanFilterBar';
import { OceanTable, type OceanColumn } from '../../shared/ocean-ui/OceanTable';
import {
  OceanConfirmDialog,
  OceanDialog,
  OceanForbiddenState,
} from '../../shared/ocean-ui/OceanOverlays';

export const OrganizationMembersPage: React.FC = () => {
  const { organizationId } = useParams<{ organizationId: string }>();
  const navigate = useNavigate();
  const { organizations, orgMembers, roles, runBackendAction } = useTadbir();

  const org = useMemo(
    () => organizations.find((o) => o.id === organizationId) ?? null,
    [organizations, organizationId]
  );

  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedMember, setSelectedMember] = useState<OrganizationMember | null>(null);
  const [pendingRoleKey, setPendingRoleKey] = useState('');
  const [removeTarget, setRemoveTarget] = useState<OrganizationMember | null>(null);

  const allOrgMembers = useMemo(
    () => (org ? orgMembers.filter((m) => m.organizationId === org.id) : []),
    [org, orgMembers]
  );
  const orgScopedRoles = useMemo(
    () => roles.filter((r) => r.scope === 'organization'),
    [roles]
  );

  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allOrgMembers.filter((m) => {
      if (roleFilter !== 'all' && m.roleKey !== roleFilter) return false;
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.roleTitle.toLowerCase().includes(q)
      );
    });
  }, [allOrgMembers, query, roleFilter, statusFilter]);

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

  const openMemberModal = (member: OrganizationMember) => {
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
    setSelectedMember(null);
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

  const activeMembersCount = allOrgMembers.filter((m) => m.status === 'active').length;
  const suspendedCount = allOrgMembers.filter((m) => m.status !== 'active').length;
  const activeFilterCount = (roleFilter !== 'all' ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0);

  const columns: OceanColumn<OrganizationMember>[] = [
    {
      key: 'member',
      header: 'نام و ایمیل عضو',
      render: (row) => (
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[var(--tadbir-text-primary)]">{row.fullName}</span>
            {row.isOwner && <OceanStatusBadge tone="info" label="مالک" />}
          </div>
          <p dir="ltr" className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)] text-right">
            {row.email}
          </p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'نقش سازمانی',
      render: (row) => <span className="text-[var(--tadbir-text-secondary)]">{row.roleTitle}</span>,
    },
    {
      key: 'workspaces',
      header: 'فضاهای کاری مجاز',
      render: (row) => (
        <span className="tabular-nums text-[var(--tadbir-text-secondary)]">
          {toPersianDigits(row.workspaceCount)} فضا
        </span>
      ),
    },
    {
      key: 'status',
      header: 'وضعیت عضویت',
      render: (row) =>
        row.status === 'active' ? (
          <OceanStatusBadge tone="success" label="فعال" />
        ) : (
          <OceanStatusBadge tone="warning" label="تعلیق‌شده" />
        ),
    },
    {
      key: 'joined',
      header: 'تاریخ عضویت',
      render: (row) => (
        <span className="text-[12px] text-[var(--tadbir-text-muted)]">{row.joinedAtJalali}</span>
      ),
    },
    {
      key: 'actions',
      header: 'مدیریت',
      align: 'end',
      render: (row) => (
        <OceanButton
          variant="secondary"
          size="xs"
          onClick={(e) => {
            e.stopPropagation();
            openMemberModal(row);
          }}
        >
          ویرایش نقش
        </OceanButton>
      ),
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow={`مدیریت سازمان · ${org.name}`}
        title="اعضای سازمان"
        subtitle="مدیریت عضویت همکاران، نقش‌های سازمانی و وضعیت دسترسی هر کاربر به فضاهای کاری."
        actions={
          canInvite ? (
            <OceanButton
              variant="primary"
              size="sm"
              icon={<MailPlus className="w-4 h-4" />}
              onClick={() => navigate(`/organizations/${org.id}/invitations`)}
            >
              ارسال دعوت‌نامه جدید
            </OceanButton>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>کل اعضای سازمان</span>
            <Users className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(allOrgMembers.length)} نفر
          </p>
        </OceanWidget>
        <OceanWidget className="space-y-1">
          <span className="text-[12px] text-[var(--tadbir-text-muted)]">اعضای فعال</span>
          <p className="text-[20px] font-bold text-[var(--tadbir-success-fg)] tabular-nums">
            {toPersianDigits(activeMembersCount)} نفر
          </p>
        </OceanWidget>
        <OceanWidget className="space-y-1">
          <span className="text-[12px] text-[var(--tadbir-text-muted)]">تعلیق‌شده</span>
          <p className="text-[20px] font-bold text-[var(--tadbir-warning-fg)] tabular-nums">
            {toPersianDigits(suspendedCount)} نفر
          </p>
        </OceanWidget>
      </div>

      <OceanFilterBar
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="جستجوی نام، ایمیل یا نقش سازمانی..."
        activeFilterCount={activeFilterCount}
        onResetFilters={() => {
          setRoleFilter('all');
          setStatusFilter('all');
        }}
        filterColumns={2}
      >
        <OceanField label="نقش سازمانی">
          <OceanSelect
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            options={[
              { value: 'all', label: 'همه نقش‌ها' },
              ...orgScopedRoles.map((r) => ({ value: r.key, label: r.title })),
            ]}
          />
        </OceanField>
        <OceanField label="وضعیت عضویت">
          <OceanSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'همه وضعیت‌ها' },
              { value: 'active', label: 'فعال' },
              { value: 'suspended', label: 'تعلیق‌شده' },
            ]}
          />
        </OceanField>
      </OceanFilterBar>

      <OceanTable
        data={filteredMembers}
        columns={columns}
        keyExtractor={(row) => row.id}
        onRowClick={openMemberModal}
        emptyTitle="عضوی با این مشخصات یافت نشد"
        emptyDescription="فیلترهای جستجو را پاک کنید یا از بخش دعوت‌نامه‌ها عضو جدید اضافه کنید."
      />

      {/* Lightweight Member Role Management Modal (replaces banned slide-over drawer) */}
      <OceanDialog
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        title={selectedMember?.fullName ?? ''}
        description={selectedMember?.email}
        footer={
          selectedMember && canManage ? (
            <>
              <OceanButton variant="secondary" size="sm" onClick={() => setSelectedMember(null)}>
                بستن
              </OceanButton>
              <OceanButton
                variant="primary"
                size="sm"
                icon={<UserCheck className="w-4 h-4" />}
                disabled={pendingRoleKey === selectedMember.roleKey || selectedMember.isOwner}
                onClick={handleUpdateRole}
              >
                ثبت تغییر نقش
              </OceanButton>
            </>
          ) : (
            <OceanButton variant="secondary" size="sm" onClick={() => setSelectedMember(null)}>
              بستن
            </OceanButton>
          )
        }
      >
        {selectedMember && (
          <div className="space-y-4">
            <OceanPanel className="space-y-2 text-[12.5px]">
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">وضعیت عضویت</span>
                <OceanStatusBadge
                  tone={selectedMember.status === 'active' ? 'success' : 'warning'}
                  label={selectedMember.status === 'active' ? 'فعال' : 'تعلیق‌شده'}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">تاریخ عضویت</span>
                <span className="text-[var(--tadbir-text-primary)]">{selectedMember.joinedAtJalali}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">آخرین فعالیت</span>
                <span className="text-[var(--tadbir-text-primary)]">{selectedMember.lastActiveJalali}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">تعداد فضاهای کاری</span>
                <span className="tabular-nums text-[var(--tadbir-text-primary)]">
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
                  : undefined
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
              <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] space-y-2.5">
                <p className="text-[12.5px] font-semibold text-[var(--tadbir-text-primary)]">
                  لغو عضویت در سازمان
                </p>
                {!selectedRemoveGuard.allowed ? (
                  <div className="rounded-[12px] border border-[var(--tadbir-warning-border)] bg-[var(--tadbir-warning-bg)] p-3 flex items-start gap-2 text-[12px] text-[var(--tadbir-warning-fg)]">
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
      </OceanDialog>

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
