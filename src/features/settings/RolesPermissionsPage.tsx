import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckSquare,
  Copy,
  Edit3,
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { FieldLabel, TextArea, TextInput } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { AnimatedTabPanel, AnimatedTabs } from '../../components/ui/AnimatedTabs';
import {
  ContentLoadingOverlay,
  RoleMatrixSkeleton,
  StatusText,
} from '../../components/ui/StateViews';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { PERMISSION_CATALOG } from '../../data/cmsAndRolesData';
import { formatPersianNumber } from '../../domain/formatters';
import type { PermissionKey, RoleDefinition } from '../../domain/types';
import { useAdminStore } from '../../services/store';

type RbacTab = 'matrix' | 'assignments' | 'session';

const EMPTY_PERMS: Record<PermissionKey, boolean> = {
  canIssueInvoice: false,
  canOverrideInvoicePrice: false,
  canEditInvoicePayments: false,
  canEditPriceLists: false,
  canTransferStock: false,
  canAdjustInventory: false,
  canManageFinance: false,
  canManageCms: false,
  canManageUsers: false,
  canManageRoles: false,
};

export function RolesPermissionsPage() {
  const {
    roles,
    staffUsers,
    permissions,
    createRole,
    updateRole,
    deleteRole,
    toggleRolePermission,
    assignUserRole,
    bulkAssignUsersRole,
    applyRoleToSession,
    togglePermission,
    pushToast,
  } = useAdminStore();

  const [activeTab, setActiveTab] = useState<RbacTab>('matrix');
  const [refreshing, setRefreshing] = useState(false);

  // Create / Edit Role modal
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [roleName, setRoleName] = useState('');
  const [roleCode, setRoleCode] = useState('');
  const [roleDescription, setRoleDescription] = useState('');
  const [rolePermsDraft, setRolePermsDraft] = useState<Record<PermissionKey, boolean>>(EMPTY_PERMS);
  const [roleError, setRoleError] = useState<string | null>(null);

  // Delete role confirmation modal
  const [deletingRole, setDeletingRole] = useState<RoleDefinition | null>(null);

  // Bulk user assignment state
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [bulkRoleId, setBulkRoleId] = useState<string>(roles[1]?.id ?? roles[0]?.id ?? '');

  const groupedCatalog = useMemo(() => {
    const groups = new Map<string, typeof PERMISSION_CATALOG>();
    for (const item of PERMISSION_CATALOG) {
      const list = groups.get(item.module) ?? [];
      list.push(item);
      groups.set(item.module, list);
    }
    return Array.from(groups.entries());
  }, []);

  const roleUserCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of roles) counts[r.id] = 0;
    for (const u of staffUsers) {
      counts[u.roleId] = (counts[u.roleId] ?? 0) + 1;
    }
    return counts;
  }, [roles, staffUsers]);

  const roleOptions = useMemo(
    () =>
      roles.map((r) => ({
        value: r.id,
        label: r.name,
        description: `${r.code} · ${formatPersianNumber(
          Object.values(r.permissions).filter(Boolean).length
        )} مجوز فعال`,
      })),
    [roles]
  );

  const triggerRefresh = () => {
    setRefreshing(true);
    window.setTimeout(() => setRefreshing(false), 420);
  };

  const openCreateRoleModal = (template?: RoleDefinition) => {
    setEditingRoleId(null);
    setRoleName(template ? `کپی از ${template.name}` : '');
    setRoleCode(
      template
        ? `${template.code}-2`
        : `RL-CUSTOM-${roles.filter((r) => !r.isSystem).length + 1}`
    );
    setRoleDescription(template?.description ?? '');
    setRolePermsDraft(template ? { ...template.permissions } : { ...EMPTY_PERMS });
    setRoleError(null);
    setRoleModalOpen(true);
  };

  const openEditRoleModal = (role: RoleDefinition) => {
    setEditingRoleId(role.id);
    setRoleName(role.name);
    setRoleCode(role.code);
    setRoleDescription(role.description);
    setRolePermsDraft({ ...role.permissions });
    setRoleError(null);
    setRoleModalOpen(true);
  };

  const handleSaveRole = () => {
    if (!roleName.trim()) {
      setRoleError('عنوان نقش الزامی است.');
      return;
    }
    if (!roleCode.trim()) {
      setRoleError('کد یکتای نقش الزامی است.');
      return;
    }
    if (editingRoleId) {
      updateRole(editingRoleId, {
        name: roleName.trim(),
        code: roleCode.trim().toUpperCase(),
        description: roleDescription.trim(),
      });
    } else {
      createRole({
        name: roleName.trim(),
        code: roleCode.trim().toUpperCase(),
        description: roleDescription.trim() || 'نقش سفارشی تعریف‌شده در ماتریس دسترسی',
        isSystem: false,
        permissions: rolePermsDraft,
      });
    }
    setRoleModalOpen(false);
  };

  const handleConfirmDeleteRole = () => {
    if (!deletingRole) return;
    const res = deleteRole(deletingRole.id);
    if (!res.ok && res.error) {
      pushToast({ tone: 'error', title: 'امکان حذف نقش نیست', description: res.error });
    }
    setDeletingRole(null);
  };

  const handleToggleAllForRole = (role: RoleDefinition) => {
    const allEnabled = PERMISSION_CATALOG.every((p) => role.permissions[p.key]);
    for (const perm of PERMISSION_CATALOG) {
      if (role.permissions[perm.key] === allEnabled) {
        toggleRolePermission(role.id, perm.key);
      }
    }
  };

  const allUsersSelected =
    staffUsers.length > 0 && selectedUserIds.length === staffUsers.length;
  const someUsersSelected =
    selectedUserIds.length > 0 && selectedUserIds.length < staffUsers.length;

  const toggleAllUsers = (checked: boolean) => {
    setSelectedUserIds(checked ? staffUsers.map((u) => u.id) : []);
  };

  const toggleSingleUser = (userId: string, checked: boolean) => {
    setSelectedUserIds((prev) =>
      checked ? [...prev, userId] : prev.filter((id) => id !== userId)
    );
  };

  const handleBulkAssign = () => {
    if (!bulkRoleId || selectedUserIds.length === 0) return;
    bulkAssignUsersRole(selectedUserIds, bulkRoleId);
    setSelectedUserIds([]);
  };

  const totalActiveSessionPerms = PERMISSION_CATALOG.filter(
    (p) => Boolean(permissions[p.key])
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="تنظیمات پیشرفته نقش‌ها و ماتریس مجوزها"
        subtitle="تعریف نقش‌های سازمانی، پیکربندی ماتریس مجوزها بر اساس ماژول و انتساب مستقیم یا گروهی کاربران"
        meta={`${formatPersianNumber(roles.length)} نقش تعریف‌شده · ${formatPersianNumber(
          staffUsers.length
        )} کاربر`}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              loading={refreshing}
              icon={<RefreshCw className="w-4 h-4" />}
              onClick={triggerRefresh}
            >
              بروزرسانی ماتریس
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => openCreateRoleModal()}
            >
              تعریف نقش جدید
            </Button>
          </>
        }
      />

      {/* KPI Strip — unified hairline card */}
      <div className="woodsy-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#E8ECF4]">
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[#6F7A90]">کل نقش‌های سامانه</p>
          <p className="text-[20px] font-bold text-[#171F2E] mt-1 tabular-nums">
            {formatPersianNumber(roles.length)} نقش
          </p>
          <p className="text-[12px] text-[#5B657A] mt-0.5">
            {formatPersianNumber(roles.filter((r) => !r.isSystem).length)} نقش سفارشی
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[#6F7A90]">مجوزهای تحت کنترل</p>
          <p className="text-[20px] font-bold text-[#171F2E] mt-1 tabular-nums">
            {formatPersianNumber(PERMISSION_CATALOG.length)} مجوز
          </p>
          <p className="text-[12px] text-[#5B657A] mt-0.5">در ۵ ماژول عملیاتی</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[#6F7A90]">کاربران منتسب‌شده</p>
          <p className="text-[20px] font-bold text-[#171F2E] mt-1 tabular-nums">
            {formatPersianNumber(staffUsers.length)} نفر
          </p>
          <p className="text-[12px] text-[#1D7A56] mt-0.5">
            {formatPersianNumber(staffUsers.filter((u) => u.status === 'active').length)} کاربر فعال
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[#6F7A90]">نقش فعال نشست فعلی</p>
          <p className="text-[15.5px] font-bold text-[#354B7C] mt-1.5 truncate">
            {permissions.roleName}
          </p>
          <p className="text-[12px] text-[#5B657A] mt-0.5 tabular-nums">
            {formatPersianNumber(totalActiveSessionPerms)} از{' '}
            {formatPersianNumber(PERMISSION_CATALOG.length)} مجوز باز
          </p>
        </div>
      </div>

      <AnimatedTabs<RbacTab>
        layoutId="rbac-main-tabs"
        activeId={activeTab}
        onChange={setActiveTab}
        tabs={[
          {
            id: 'matrix',
            label: 'ماتریس مجوزها و نقش‌ها',
            count: roles.length,
            icon: <ShieldCheck className="w-4 h-4" />,
          },
          {
            id: 'assignments',
            label: 'انتساب کاربران به نقش‌ها',
            count: staffUsers.length,
            icon: <Users className="w-4 h-4" />,
          },
          {
            id: 'session',
            label: 'شبیه‌ساز دسترسی نشست فعلی',
            icon: <UserCheck className="w-4 h-4" />,
          },
        ]}
      />

      {refreshing ? (
        <RoleMatrixSkeleton />
      ) : (
        <AnimatedTabPanel activeKey={activeTab}>
          {activeTab === 'matrix' && (
            <div className="space-y-5">
              {/* Role Cards Strip */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {roles.map((role) => {
                  const enabledCount = PERMISSION_CATALOG.filter(
                    (p) => role.permissions[p.key]
                  ).length;
                  const usersInRole = roleUserCounts[role.id] ?? 0;
                  return (
                    <div
                      key={role.id}
                      className="woodsy-card p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <Shield className="w-4 h-4 text-[#354B7C] shrink-0" />
                              <h3 className="text-[14px] font-semibold text-[#171F2E] truncate">
                                {role.name}
                              </h3>
                            </div>
                            <p className="text-[11.5px] text-[#6F7A90] mt-0.5 flex items-center gap-1.5">
                              <span className="font-mono" dir="ltr">
                                {role.code}
                              </span>
                              <span>·</span>
                              <span>{role.isSystem ? 'پایه سامانه' : 'سفارشی'}</span>
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              title="ویرایش مشخصات نقش"
                              onClick={() => openEditRoleModal(role)}
                              className="p-1.5 rounded-lg text-[#5B657A] hover:text-[#171F2E] hover:bg-[#EFF3FA] transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="کپی‌برداری به نقش جدید"
                              onClick={() => openCreateRoleModal(role)}
                              className="p-1.5 rounded-lg text-[#5B657A] hover:text-[#171F2E] hover:bg-[#EFF3FA] transition-colors cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            {!role.isSystem && (
                              <button
                                type="button"
                                title="حذف نقش سفارشی"
                                onClick={() => setDeletingRole(role)}
                                className="p-1.5 rounded-lg text-[#C23B4B] hover:bg-[#FDF1F2] transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-[12.5px] text-[#5B657A] mt-2 leading-relaxed line-clamp-2">
                          {role.description}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#EDF0F6] flex items-center justify-between gap-2 text-[12px]">
                        <span className="text-[#4B566B] tabular-nums">
                          <strong className="text-[#171F2E]">
                            {formatPersianNumber(enabledCount)}
                          </strong>{' '}
                          از {formatPersianNumber(PERMISSION_CATALOG.length)} مجوز ·{' '}
                          <strong className="text-[#354B7C]">
                            {formatPersianNumber(usersInRole)}
                          </strong>{' '}
                          کاربر
                        </span>
                        <button
                          type="button"
                          onClick={() => applyRoleToSession(role.id)}
                          className="text-[#354B7C] font-medium hover:underline cursor-pointer"
                        >
                          تست در نشست
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Interactive Role x Permission Matrix */}
              <div className="woodsy-card overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E8ECF4] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h2 className="text-[15px] font-semibold text-[#171F2E]">
                      ماتریس جامع نقش‌ها × مجوزهای عملیاتی
                    </h2>
                    <p className="text-[12.5px] text-[#6F7A90] mt-0.5">
                      با کلیک بر روی هر چک‌باکس، دسترسی نقش مربوطه و کاربران آن به‌صورت آنی بروزرسانی می‌شود.
                    </p>
                  </div>
                  <span className="text-[12px] text-[#5B657A] inline-flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-[#354B7C]" />
                    تغییرات بلافاصله ذخیره می‌شوند
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse min-w-[780px]">
                    <thead>
                      <tr className="bg-[#F7F9FC] border-b border-[#E8ECF4]">
                        <th className="text-right py-3.5 px-5 text-[12.5px] font-semibold text-[#3A4458] w-[320px]">
                          ماژول و عنوان مجوز
                        </th>
                        {roles.map((role) => {
                          const allChecked = PERMISSION_CATALOG.every(
                            (p) => role.permissions[p.key]
                          );
                          const someChecked =
                            !allChecked &&
                            PERMISSION_CATALOG.some((p) => role.permissions[p.key]);
                          return (
                            <th
                              key={role.id}
                              className="py-3 px-3 text-center align-bottom min-w-[118px]"
                            >
                              <div className="flex flex-col items-center gap-1.5">
                                <span className="text-[12.5px] font-semibold text-[#171F2E] leading-tight">
                                  {role.name}
                                </span>
                                <span className="text-[11px] font-normal text-[#6F7A90] tabular-nums">
                                  {formatPersianNumber(roleUserCounts[role.id] ?? 0)} کاربر
                                </span>
                                <Checkbox
                                  size="sm"
                                  checked={allChecked}
                                  indeterminate={someChecked}
                                  ariaLabel={`انتخاب همه مجوزها برای ${role.name}`}
                                  onChange={() => handleToggleAllForRole(role)}
                                />
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {groupedCatalog.map(([moduleName, perms]) => (
                        <React.Fragment key={moduleName}>
                          <tr className="bg-[#F3F6FB]/75 border-y border-[#E8ECF4]">
                            <td
                              colSpan={roles.length + 1}
                              className="py-2 px-5 text-[12px] font-semibold text-[#354B7C]"
                            >
                              {moduleName}
                            </td>
                          </tr>
                          {perms.map((perm) => (
                            <tr
                              key={perm.key}
                              className="border-b border-[#EDF0F6] hover:bg-[#FAFBFD] transition-colors"
                            >
                              <td className="py-3.5 px-5">
                                <p className="text-[13px] font-medium text-[#171F2E]">
                                  {perm.title}
                                </p>
                                <p className="text-[11.5px] text-[#6F7A90] mt-0.5 leading-relaxed">
                                  {perm.description}
                                </p>
                              </td>
                              {roles.map((role) => {
                                const allowed = Boolean(role.permissions[perm.key]);
                                return (
                                  <td key={role.id} className="py-3 px-3 text-center">
                                    <div className="inline-flex justify-center">
                                      <Checkbox
                                        checked={allowed}
                                        ariaLabel={`${perm.title} برای ${role.name}`}
                                        onChange={() => toggleRolePermission(role.id, perm.key)}
                                      />
                                    </div>
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'assignments' && (
            <div className="woodsy-card overflow-hidden">
              <div className="p-5 border-b border-[#E8ECF4] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#171F2E]">
                    انتساب نقش به کاربران و کارکنان
                  </h2>
                  <p className="text-[12.5px] text-[#6F7A90] mt-0.5">
                    نقش هر عضو تیم را به‌صورت تکی از میان نقش‌های تعریف‌شده تغییر دهید یا چند کاربر را به‌صورت گروهی به یک نقش منتقل کنید.
                  </p>
                </div>
              </div>

              {/* Bulk Action Toolbar */}
              {selectedUserIds.length > 0 && (
                <div className="px-5 py-3 bg-[#EDF1F9] border-b border-[#D4DFEE] flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[13px] font-medium text-[#283A63] tabular-nums">
                    {formatPersianNumber(selectedUserIds.length)} کاربر انتخاب شده است
                  </span>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <CustomSelect
                      size="sm"
                      value={bulkRoleId}
                      onChange={setBulkRoleId}
                      options={roleOptions}
                      ariaLabel="انتخاب نقش برای انتساب گروهی"
                      className="w-56"
                    />
                    <Button variant="primary" size="sm" onClick={handleBulkAssign}>
                      اعمال نقش به انتخاب‌شده‌ها
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedUserIds([])}
                    >
                      لغو انتخاب
                    </Button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full border-collapse min-w-[740px]">
                  <thead>
                    <tr className="bg-[#F7F9FC] border-b border-[#E8ECF4] text-right text-[12px] font-semibold text-[#5B657A]">
                      <th className="py-3 px-5 w-12">
                        <Checkbox
                          size="sm"
                          checked={allUsersSelected}
                          indeterminate={someUsersSelected}
                          ariaLabel="انتخاب همه کاربران"
                          onChange={toggleAllUsers}
                        />
                      </th>
                      <th className="py-3 px-4">کاربر و واحد</th>
                      <th className="py-3 px-4">وضعیت حساب</th>
                      <th className="py-3 px-4">نقش فعلی و انتساب</th>
                      <th className="py-3 px-4">تعداد مجوز فعال</th>
                      <th className="py-3 px-4 text-left">پروفایل</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF0F6]">
                    {staffUsers.map((user) => {
                      const isSelected = selectedUserIds.includes(user.id);
                      const enabledPerms = PERMISSION_CATALOG.filter(
                        (p) => Boolean(user.permissions[p.key])
                      ).length;
                      return (
                        <tr
                          key={user.id}
                          className={`transition-colors ${
                            isSelected ? 'bg-[#F4F7FC]' : 'hover:bg-[#FAFBFD]'
                          }`}
                        >
                          <td className="py-3.5 px-5">
                            <Checkbox
                              size="sm"
                              checked={isSelected}
                              ariaLabel={`انتخاب ${user.fullName}`}
                              onChange={(c) => toggleSingleUser(user.id, c)}
                            />
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="text-[13.5px] font-semibold text-[#171F2E]">
                              {user.fullName}
                            </p>
                            <p className="text-[12px] text-[#6F7A90]">
                              {user.department} · {user.branchName}
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusText
                              tone={
                                user.status === 'active'
                                  ? 'success'
                                  : user.status === 'invited'
                                    ? 'info'
                                    : 'neutral'
                              }
                              label={
                                user.status === 'active'
                                  ? 'فعال'
                                  : user.status === 'invited'
                                    ? 'در انتظار دعوت'
                                    : 'غیرفعال'
                              }
                            />
                          </td>
                          <td className="py-3.5 px-4 w-[280px]">
                            <CustomSelect
                              size="sm"
                              value={user.roleId}
                              options={roleOptions}
                              ariaLabel={`انتخاب نقش برای ${user.fullName}`}
                              onChange={(nextRoleId) => assignUserRole(user.id, nextRoleId, true)}
                            />
                          </td>
                          <td className="py-3.5 px-4 text-[13px] text-[#3A4458] tabular-nums">
                            {formatPersianNumber(enabledPerms)} از{' '}
                            {formatPersianNumber(PERMISSION_CATALOG.length)} مجوز
                          </td>
                          <td className="py-3.5 px-4 text-left">
                            <Link
                              to={`/settings/staff/${user.id}`}
                              className="text-[12.5px] font-medium text-[#354B7C] hover:underline"
                            >
                              مشاهده پروفایل
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'session' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 woodsy-card p-5 space-y-4">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#171F2E]">
                    اعمال سریع نقش روی نشست فعلی
                  </h2>
                  <p className="text-[12.5px] text-[#6F7A90] mt-1 leading-relaxed">
                    برای آزمایش محدودیت‌های واقعی (مانند قفل‌شدن ویرایش پرداخت‌ها، صدور فاکتور یا انتقال انبار)، یکی از نقش‌ها را روی نشست فعلی خود اعمال کنید.
                  </p>
                </div>

                <div className="space-y-2">
                  {roles.map((role) => {
                    const isCurrent = permissions.roleName === role.name;
                    return (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() => applyRoleToSession(role.id)}
                        className={`w-full text-right p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          isCurrent
                            ? 'bg-[#EDF1F9] border-[#354B7C] text-[#171F2E]'
                            : 'bg-white border-[#E5EAF3] hover:border-[#B6C4E0]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-semibold text-[#171F2E] truncate">
                            {role.name}
                          </p>
                          <p className="text-[11.5px] text-[#6F7A90] mt-0.5 tabular-nums">
                            {formatPersianNumber(
                              PERMISSION_CATALOG.filter((p) => role.permissions[p.key]).length
                            )}{' '}
                            مجوز فعال
                          </p>
                        </div>
                        {isCurrent && <StatusText tone="success" label="فعال" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-7 woodsy-card p-5 relative">
                <ContentLoadingOverlay active={refreshing} />
                <div className="pb-4 border-b border-[#EDF0F6] flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[15px] font-semibold text-[#171F2E]">
                      کنترل دستی مجوزهای نشست فعلی
                    </h2>
                    <p className="text-[12.5px] text-[#6F7A90] mt-0.5">
                      هر کلید را خاموش یا روشن کنید تا اثر آن در صفحات فاکتور، قیمت‌گذاری و CMS را ببینید.
                    </p>
                  </div>
                </div>
                <div className="divide-y divide-[#EDF0F6]">
                  {PERMISSION_CATALOG.map((perm) => (
                    <div
                      key={perm.key}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[#171F2E]">{perm.title}</p>
                        <p className="text-[11.5px] text-[#6F7A90] mt-0.5">{perm.description}</p>
                      </div>
                      <ToggleSwitch
                        checked={Boolean(permissions[perm.key])}
                        ariaLabel={perm.title}
                        onChange={() => togglePermission(perm.key)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </AnimatedTabPanel>
      )}

      {/* Create / Edit Role Modal */}
      <Modal
        open={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title={editingRoleId ? 'ویرایش مشخصات نقش' : 'تعریف نقش جدید سازمانی'}
        subtitle={
          editingRoleId
            ? 'نام، کد و توضیحات نقش را به‌روزرسانی کنید. مجوزها از جدول ماتریس قابل تنظیم هستند.'
            : 'عنوان و مجوزهای اولیه نقش جدید را مشخص کنید تا در ماتریس و انتساب کاربران فعال شود.'
        }
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <Button variant="secondary" size="sm" onClick={() => setRoleModalOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" onClick={handleSaveRole}>
              {editingRoleId ? 'ذخیره تغییرات' : 'ایجاد نقش'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {roleError && (
            <p className="text-[12.5px] text-[#C23B4B] bg-[#FDF1F2] border border-[#F1CDD2] rounded-xl px-3.5 py-2.5">
              {roleError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>عنوان نقش</FieldLabel>
              <TextInput
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                placeholder="مثلاً: مدیر محتوا و شبکه‌های اجتماعی"
              />
            </div>
            <div>
              <FieldLabel required>کد نقش (انگلیسی)</FieldLabel>
              <TextInput
                dir="ltr"
                value={roleCode}
                onChange={(e) => setRoleCode(e.target.value)}
                placeholder="RL-CONTENT"
              />
            </div>
          </div>

          <div>
            <FieldLabel>توضیحات و شرح وظایف نقش</FieldLabel>
            <TextArea
              rows={2}
              value={roleDescription}
              onChange={(e) => setRoleDescription(e.target.value)}
              placeholder="شرح کوتاه حیطه مسئولیت این نقش در وودزی تویز..."
            />
          </div>

          {!editingRoleId && (
            <div className="pt-2 border-t border-[#EDF0F6] space-y-3">
              <p className="text-[13px] font-semibold text-[#171F2E]">
                انتخاب مجوزهای اولیه نقش
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pl-1">
                {PERMISSION_CATALOG.map((perm) => (
                  <div
                    key={perm.key}
                    className="p-2.5 rounded-xl border border-[#E8ECF4] bg-[#FAFBFD]"
                  >
                    <Checkbox
                      size="sm"
                      checked={rolePermsDraft[perm.key]}
                      onChange={(checked) =>
                        setRolePermsDraft((prev) => ({ ...prev, [perm.key]: checked }))
                      }
                      label={perm.title}
                      description={perm.module}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Delete Role Confirm Modal */}
      <Modal
        open={Boolean(deletingRole)}
        onClose={() => setDeletingRole(null)}
        title="حذف نقش سفارشی"
        subtitle="این عملیات تنها برای نقش‌هایی که هیچ کاربر فعالی ندارند مجاز است."
        size="sm"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <Button variant="secondary" size="sm" onClick={() => setDeletingRole(null)}>
              انصراف
            </Button>
            <Button variant="danger" size="sm" onClick={handleConfirmDeleteRole}>
              حذف نهایی نقش
            </Button>
          </div>
        }
      >
        <p className="text-[13px] text-[#3A4458] leading-relaxed">
          آیا از حذف نقش <strong className="text-[#171F2E]">{deletingRole?.name}</strong> اطمینان دارید؟
        </p>
      </Modal>
    </div>
  );
}
