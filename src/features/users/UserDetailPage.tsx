import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  Building2,
  CheckCircle2,
  Edit3,
  KeyRound,
  LogOut,
  Mail,
  MonitorSmartphone,
  Phone,
  Shield,
  ShieldCheck,
  UserCheck,
  UserMinus,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabPanel, AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Field, Input, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { PERMISSION_CATALOG } from '../../data/cmsAndRolesData';
import { formatPersianNumber } from '../../domain/formatters';
import { useAdminStore } from '../../services/store';

export function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    roles,
    staffUsers,
    auditActions,
    updateStaffUser,
    assignUserRole,
    toggleStaffUserStatus,
    terminateStaffSession,
  } = useAdminStore();

  const user = useMemo(() => staffUsers.find((u) => u.id === id) ?? null, [staffUsers, id]);

  const [activeTab, setActiveTab] = useState<'profile' | 'activity' | 'security'>('profile');
  const [editOpen, setEditOpen] = useState(false);

  const [fullName, setFullName] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [department, setDepartment] = useState('');
  const [branchName, setBranchName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');

  const userLogs = useMemo(() => {
    if (!user) return [];
    return auditActions.filter((a) => a.actorName === user.fullName);
  }, [auditActions, user]);

  const assignedRole = useMemo(
    () => (user ? roles.find((r) => r.id === user.roleId) ?? null : null),
    [roles, user]
  );

  const roleOptions = useMemo(
    () =>
      roles.map((r) => ({
        value: r.id,
        label: r.name,
        description: r.code,
      })),
    [roles]
  );

  if (!user) {
    return (
      <div className="woodsy-card">
        <EmptyState
          title="کاربر موردنظر یافت نشد"
          description="احتمالاً شناسه کاربر نادرست است."
          action={
            <Button variant="primary" onClick={() => navigate('/settings/staff')}>
              بازگشت به فهرست کاربران
            </Button>
          }
        />
      </div>
    );
  }

  const openEditModal = () => {
    setFullName(user.fullName);
    setSelectedRoleId(user.roleId);
    setDepartment(user.department);
    setBranchName(user.branchName);
    setEmail(user.email);
    setPhone(user.phone);
    setNotes(user.notes ?? '');
    setEditOpen(true);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    const chosenRole = roles.find((r) => r.id === selectedRoleId);
    updateStaffUser(user.id, {
      fullName: fullName.trim(),
      roleId: chosenRole ? chosenRole.id : user.roleId,
      roleTitle: chosenRole ? chosenRole.name : user.roleTitle,
      department: department.trim(),
      branchName: branchName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      notes: notes.trim(),
    });
    setEditOpen(false);
  };

  const assignedRoleEnabledPerms = assignedRole
    ? PERMISSION_CATALOG.filter((p) => Boolean(assignedRole.permissions[p.key]))
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={user.fullName}
        subtitle={`${assignedRole?.name ?? user.roleTitle} · ${user.department} · ${user.branchName}`}
        meta={
          <span className="inline-flex items-center gap-2">
            <StatusText
              tone={user.status === 'active' ? 'success' : 'neutral'}
              label={user.status === 'active' ? 'حساب فعال' : 'حساب غیرفعال'}
            />
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[var(--tadbir-text-secondary)]">{user.code}</span>
          </span>
        }
        backTo="/settings/staff"
        backLabel="بازگشت به فهرست کاربران"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<Edit3 className="w-3.5 h-3.5" />}
              onClick={openEditModal}
            >
              ویرایش پروفایل
            </Button>
            <Button
              variant={user.status === 'active' ? 'subtle' : 'primary'}
              size="sm"
              icon={
                user.status === 'active' ? (
                  <UserMinus className="w-3.5 h-3.5" />
                ) : (
                  <UserCheck className="w-3.5 h-3.5" />
                )
              }
              onClick={() => toggleStaffUserStatus(user.id)}
            >
              {user.status === 'active' ? 'غیرفعال‌سازی حساب' : 'فعال‌سازی حساب'}
            </Button>
          </div>
        }
      />

      {/* Profile Header + KPI Strip */}
      <section className="woodsy-card overflow-hidden">
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--tadbir-border-subtle)]">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#2563EB] text-white text-[18px] font-bold flex items-center justify-center shrink-0">
              {user.avatarInitials}
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--tadbir-text-primary)]">
                {user.fullName}
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-[12.5px] text-[var(--tadbir-text-secondary)] mt-1">
                <span className="inline-flex items-center gap-1.5" dir="ltr">
                  <Mail className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)]" />
                  {user.email}
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Phone className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)]" />
                  {user.phone}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)]" />
                  {user.branchName}
                </span>
              </div>
            </div>
          </div>
          <div className="text-left text-[12px] text-[var(--tadbir-text-muted)] tabular-nums">
            <p>تاریخ عضویت: {user.joinedAtJalali}</p>
            <p className="mt-0.5 text-[var(--tadbir-text-primary)] font-medium">
              آخرین فعالیت: {user.lastActiveJalali}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
          <div className="p-4">
            <p className="text-[12px] text-[var(--tadbir-text-muted)]">نقش سازمانی فعلی</p>
            <p className="text-[16px] font-semibold text-[var(--tadbir-text-primary)] mt-1 truncate">
              {assignedRole?.name ?? user.roleTitle}
            </p>
            {assignedRole && (
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)] font-mono mt-0.5" dir="ltr">
                {assignedRole.code}
              </p>
            )}
          </div>
          <div className="p-4">
            <p className="text-[12px] text-[var(--tadbir-text-muted)]">عملیات ثبت‌شده در تاریخچه</p>
            <p className="text-[17px] font-semibold text-[#2563EB] dark:text-blue-400 tabular-nums mt-1">
              {formatPersianNumber(userLogs.length)} رویداد ثبت‌شده
            </p>
          </div>
          <div className="p-4">
            <p className="text-[12px] text-[var(--tadbir-text-muted)]">نشست‌های فعال هم‌زمان</p>
            <p className="text-[17px] font-semibold text-[var(--tadbir-success-fg)] tabular-nums mt-1">
              {formatPersianNumber(user.sessions.length)} دستگاه متصل
            </p>
          </div>
        </div>
      </section>

      {/* Animated Tabs */}
      <AnimatedTabs
        layoutId="user-detail-tabs"
        variant="underline"
        activeId={activeTab}
        onChange={(v) => setActiveTab(v as typeof activeTab)}
        tabs={[
          { id: 'profile', label: 'پروفایل و نقش کاربری' },
          { id: 'activity', label: 'تاریخچه فعالیت‌ها', count: userLogs.length },
          { id: 'security', label: 'نشست‌های فعال و امنیت', count: user.sessions.length },
        ]}
      />

      <AnimatedTabPanel tabKey={activeTab}>
        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Role Assignment Card (Assigned Defined Roles — No Per-User Matrix) */}
            <section className="lg:col-span-8 woodsy-card overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4.5 h-4.5 text-[#2563EB] dark:text-blue-400 shrink-0" />
                  <div>
                    <h3 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                      انتساب نقش سازمانی به کاربر
                    </h3>
                    <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                      یکی از نقش‌های تعریف‌شده سامانه را برای این کاربر انتخاب کنید. دسترسی‌های کاربر مستقیماً از نقش انتخاب‌شده پیروی می‌کند.
                    </p>
                  </div>
                </div>
                <Link
                  to="/settings/roles"
                  className="text-[12px] font-medium text-[#2563EB] dark:text-blue-400 hover:underline shrink-0"
                >
                  مدیریت تعریف نقش‌ها
                </Link>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {roles.map((role) => {
                    const isAssigned = user.roleId === role.id;
                    const permCount = PERMISSION_CATALOG.filter((p) =>
                      Boolean(role.permissions[p.key])
                    ).length;
                    return (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() => {
                          if (!isAssigned) {
                            assignUserRole(user.id, role.id, true);
                          }
                        }}
                        aria-pressed={isAssigned}
                        className={`text-right p-4 rounded-2xl border transition-colors cursor-pointer flex flex-col justify-between gap-2.5 ${
                          isAssigned
                            ? 'border-[#2563EB] bg-[#EFF6FF]/85 dark:bg-blue-500/15 dark:border-blue-400/70'
                            : 'border-[#E2E8F0] dark:border-slate-700/80 bg-[var(--tadbir-glass-surface)] hover:bg-[#F5F8FE] dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Shield
                              className={`w-4 h-4 shrink-0 ${
                                isAssigned
                                  ? 'text-[#2563EB] dark:text-blue-300'
                                  : 'text-[#64748B] dark:text-slate-400'
                              }`}
                            />
                            <span className="text-[13.5px] font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                              {role.name}
                            </span>
                          </div>
                          {isAssigned && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-300 shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              نقش فعلی
                            </span>
                          )}
                        </div>
                        <p className="text-[12px] text-[var(--tadbir-text-secondary)] leading-relaxed line-clamp-2">
                          {role.description}
                        </p>
                        <div className="flex items-center justify-between text-[11px] text-[#64748B] dark:text-slate-400 pt-1 border-t border-[#EDF1F8] dark:border-slate-800/80">
                          <span dir="ltr" className="font-mono">
                            {role.code}
                          </span>
                          <span className="tabular-nums">
                            {formatPersianNumber(permCount)} حیطه دسترسی تعریف‌شده
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Read-only summary of capabilities inherited from the assigned role */}
                {assignedRole && (
                  <div className="rounded-2xl bg-[#F8FAFD] dark:bg-[#0E1629] border border-[var(--tadbir-border-subtle)] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-100">
                        دسترسی‌های ارث‌بری‌شده از نقش «{assignedRole.name}»
                      </p>
                      <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                        فقط‌خواندنی · قابل ویرایش در صفحه نقش‌ها
                      </span>
                    </div>
                    {assignedRoleEnabledPerms.length === 0 ? (
                      <p className="text-[12px] text-[#64748B] dark:text-slate-400">
                        برای این نقش هنوز مجوز عملیاتی فعالی تعریف نشده است.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {assignedRoleEnabledPerms.map((perm) => (
                          <span
                            key={perm.key}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#152038] border border-[#E2E8F0] dark:border-slate-700 text-[11.5px] text-[#334155] dark:text-slate-200"
                          >
                            {perm.title}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>

            <section className="lg:col-span-4 woodsy-card p-5 space-y-3">
              <h3 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)] pb-2.5 border-b border-[var(--tadbir-border-subtle)]">
                شرح مسئولیت و یادداشت
              </h3>
              <p className="text-[13px] text-[var(--tadbir-text-secondary)] leading-relaxed">
                {user.notes || 'یادداشتی برای این کاربر ثبت نشده است.'}
              </p>
            </section>
          </div>
        )}

        {activeTab === 'activity' && (
          <section className="woodsy-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
              <h3 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                فهرست عملیات ثبت‌شده توسط {user.fullName}
              </h3>
            </div>
            {userLogs.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-[var(--tadbir-text-muted)]">
                هنوز رویداد عملیاتی برای این کاربر در سامانه ثبت نشده است.
              </div>
            ) : (
              <div className="divide-y divide-[var(--tadbir-border-subtle)]">
                {userLogs.map((log) => (
                  <div
                    key={log.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[var(--tadbir-glass-subtle)] dark:hover:bg-slate-800/40"
                  >
                    <div>
                      <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)]">
                        {log.actionTitle}
                      </p>
                      <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                        مرجع سند:{' '}
                        <span className="font-mono text-[#2563EB] dark:text-blue-300">
                          {log.entityRef}
                        </span>
                      </p>
                    </div>
                    <span className="text-[12px] text-[var(--tadbir-text-muted)] tabular-nums whitespace-nowrap">
                      {log.timestampJalali}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'security' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 woodsy-card overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex items-center gap-2">
                <MonitorSmartphone className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
                <h3 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                  نشست‌های فعال متصل
                </h3>
              </div>
              {user.sessions.length === 0 ? (
                <div className="p-8 text-center text-[13px] text-[var(--tadbir-text-muted)]">
                  هیچ نشست فعالی برای این کاربر باز نیست.
                </div>
              ) : (
                <div className="divide-y divide-[var(--tadbir-border-subtle)]">
                  {user.sessions.map((ses) => (
                    <div
                      key={ses.id}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)]">
                            {ses.device}
                          </p>
                          {ses.current && <StatusText tone="success" label="نشست فعلی" />}
                        </div>
                        <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
                          {ses.location} · IP:{' '}
                          <span className="font-mono" dir="ltr">
                            {ses.ipAddress}
                          </span>{' '}
                          · آخرین فعالیت: {ses.lastSeenJalali}
                        </p>
                      </div>
                      <Button
                        variant="subtle"
                        size="sm"
                        icon={<LogOut className="w-3.5 h-3.5" />}
                        onClick={() => terminateStaffSession(user.id, ses.id)}
                      >
                        خاتمه نشست
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="lg:col-span-5 woodsy-card p-5 space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[var(--tadbir-border-subtle)]">
                <KeyRound className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
                <h3 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                  سیاست امنیتی ورود
                </h3>
              </div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)]">
                    احراز هویت دو مرحله‌ای (2FA)
                  </p>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 leading-relaxed">
                    درخواست کد یک‌بارمصرف هنگام ورود از مرورگر یا دستگاه جدید.
                  </p>
                </div>
                <div className="pt-0.5">
                  <ToggleSwitch
                    checked={user.twoFactorEnabled}
                    onChange={(v) => updateStaffUser(user.id, { twoFactorEnabled: v })}
                    ariaLabel="احراز هویت دو مرحله‌ای"
                  />
                </div>
              </div>
            </section>
          </div>
        )}
      </AnimatedTabPanel>

      {/* Edit User Profile Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`ویرایش اطلاعات ${user.fullName}`}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" type="submit" form="edit-user-form">
              ذخیره تغییرات
            </Button>
          </>
        }
      >
        <form id="edit-user-form" onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="نام و نام خانوادگی" required>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </Field>
            <Field label="نقش سازمانی" required>
              <CustomSelect
                value={selectedRoleId}
                onChange={setSelectedRoleId}
                options={roleOptions}
                ariaLabel="انتخاب نقش سازمانی کاربر"
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="واحد سازمانی">
              <Input value={department} onChange={(e) => setDepartment(e.target.value)} />
            </Field>
            <Field label="شعبه / محل خدمت">
              <Input value={branchName} onChange={(e) => setBranchName(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="ایمیل">
              <Input
                dir="ltr"
                className="text-left"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label="شماره تماس">
              <Input
                dir="ltr"
                className="text-left tabular-nums"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </Field>
          </div>
          <Field label="شرح مسئولیت و یادداشت">
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="min-h-[80px]"
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
