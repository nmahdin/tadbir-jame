import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Eye,
  Plus,
  Shield,
  ShieldCheck,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { AdvancedDataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { Field, Input, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { StatusText } from '../../components/ui/StateViews';
import { formatPersianNumber } from '../../domain/formatters';
import type { StaffUser } from '../../domain/types';
import { useAdminStore } from '../../services/store';

export function UsersListPage() {
  const navigate = useNavigate();
  const { roles, staffUsers, createStaffUser, assignUserRole, bulkUpdateStaffStatus } =
    useAdminStore();

  const [statusTab, setStatusTab] = useState<'all' | 'active' | 'inactive'>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const defaultRole = roles[1] ?? roles[0];

  // Create form state
  const [fullName, setFullName] = useState('');
  const [roleId, setRoleId] = useState<string>(defaultRole?.id ?? 'sales_manager');
  const [department, setDepartment] = useState('فروش عمده');
  const [branchName, setBranchName] = useState('دفتر مرکزی تهران');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const roleSelectOptions = useMemo(
    () =>
      roles.map((r) => ({
        value: r.id,
        label: r.name,
        description: r.code,
      })),
    [roles]
  );

  const stats = useMemo(() => {
    const active = staffUsers.filter((u) => u.status === 'active').length;
    const with2fa = staffUsers.filter((u) => u.twoFactorEnabled).length;
    const sessions = staffUsers.reduce((sum, u) => sum + u.sessions.length, 0);
    return { total: staffUsers.length, active, with2fa, sessions };
  }, [staffUsers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffUsers.filter((u) => {
      if (statusTab !== 'all' && u.status !== statusTab) return false;
      if (roleFilter !== 'all' && u.roleId !== roleFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.roleTitle.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.code.toLowerCase().includes(q) ||
        u.branchName.toLowerCase().includes(q)
      );
    });
  }, [staffUsers, statusTab, roleFilter, search]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('نام و نام خانوادگی کاربر الزامی است.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('نشانی ایمیل سازمانی معتبر وارد کنید.');
      return;
    }
    const chosenRole = roles.find((r) => r.id === roleId) ?? roles[0];
    const created = createStaffUser({
      fullName,
      roleId: chosenRole?.id ?? roleId,
      roleTitle: chosenRole?.name ?? 'کاربر سامانه',
      department,
      branchName,
      email,
      phone: phone.trim() || '۰۹۱۲۰۰۰۰۰۰۰',
      twoFactorEnabled,
      notes,
    });
    setCreateOpen(false);
    setFullName('');
    setEmail('');
    setPhone('');
    setNotes('');
    setError(null);
    navigate(`/settings/staff/${created.id}`);
  };

  const columns = useMemo<DataTableColumn<StaffUser>[]>(
    () => [
      {
        id: 'user',
        header: 'کاربر و کد پرسنلی',
        sortable: true,
        sortValue: (u) => u.fullName,
        csvValue: (u) => `${u.fullName} (${u.code})`,
        render: (u) => (
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[#E9EEF7] text-[var(--tadbir-primary-text)] text-[12px] font-bold flex items-center justify-center shrink-0">
              {u.avatarInitials}
            </span>
            <div className="min-w-0">
              <Link
                to={`/settings/staff/${u.id}`}
                onClick={(e) => e.stopPropagation()}
                className="font-semibold text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)] truncate block"
              >
                {u.fullName}
              </Link>
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)] font-mono mt-0.5">
                {u.code} · {u.email}
              </p>
            </div>
          </div>
        ),
      },
      {
        id: 'role',
        header: 'نقش سازمانی',
        sortable: true,
        sortValue: (u) => u.roleTitle,
        csvValue: (u) => `${u.roleTitle} - ${u.department}`,
        render: (u) => (
          <div className="min-w-[200px] space-y-1" onClick={(e) => e.stopPropagation()}>
            <CustomSelect
              size="sm"
              value={u.roleId}
              options={roleSelectOptions}
              ariaLabel={`تغییر نقش ${u.fullName}`}
              onChange={(nextRoleId) => assignUserRole(u.id, nextRoleId, true)}
            />
            <p className="text-[11px] text-[var(--tadbir-text-muted)] truncate">
              {u.department} · {u.branchName}
            </p>
          </div>
        ),
      },
      {
        id: 'security',
        header: 'امنیت و نشست‌ها',
        csvValue: (u) => `${u.twoFactorEnabled ? '2FA فعال' : '2FA غیرفعال'} (${u.sessions.length})`,
        render: (u) => (
          <div className="text-[12px] tabular-nums">
            <p className={u.twoFactorEnabled ? 'text-[var(--tadbir-success-fg)] font-medium' : 'text-[var(--tadbir-warning-fg)]'}>
              {u.twoFactorEnabled ? 'تأیید دو مرحله‌ای فعال' : 'بدون تأیید دو مرحله‌ای'}
            </p>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
              {formatPersianNumber(u.sessions.length)} نشست فعال
            </p>
          </div>
        ),
      },
      {
        id: 'lastActive',
        header: 'آخرین فعالیت',
        sortable: true,
        sortValue: (u) => u.lastActiveJalali,
        csvValue: (u) => u.lastActiveJalali,
        render: (u) => (
          <span className="text-[12.5px] text-[var(--tadbir-text-secondary)] tabular-nums whitespace-nowrap">
            {u.lastActiveJalali}
          </span>
        ),
      },
      {
        id: 'status',
        header: 'وضعیت',
        sortable: true,
        sortValue: (u) => u.status,
        csvValue: (u) => (u.status === 'active' ? 'فعال' : 'غیرفعال'),
        render: (u) => (
          <StatusText
            tone={u.status === 'active' ? 'success' : 'neutral'}
            label={u.status === 'active' ? 'فعال' : 'غیرفعال'}
          />
        ),
      },
      {
        id: 'actions',
        header: 'پروفایل',
        align: 'left',
        render: (u) => (
          <Link to={`/settings/staff/${u.id}`} onClick={(e) => e.stopPropagation()}>
            <Button variant="subtle" size="sm" icon={<Eye className="w-3.5 h-3.5" />}>
              جزئیات
            </Button>
          </Link>
        ),
      },
    ],
    [assignUserRole, roleSelectOptions]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="کاربران و کارکنان پنل مدیریت"
        subtitle="مدیریت اعضای تیم وودزی تویز، انتساب نقش‌های تعریف‌شده و نشست‌های امنیتی فعال."
        actions={
          <div className="flex items-center gap-2">
            <Link to="/settings/roles">
              <Button variant="secondary" size="sm" icon={<Shield className="w-3.5 h-3.5" />}>
                نقش‌ها و دسترسی‌ها
              </Button>
            </Link>
            <Button
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setError(null);
                setCreateOpen(true);
              }}
            >
              افزودن کاربر جدید
            </Button>
          </div>
        }
      />

      {/* KPI Strip */}
      <section className="woodsy-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
        <div className="p-5">
          <div className="flex items-center justify-between text-[var(--tadbir-text-secondary)] text-[12.5px]">
            <span>کل کاربران سامانه</span>
            <Users className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums mt-1.5">
            {formatPersianNumber(stats.total)} نفر
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-[var(--tadbir-text-secondary)] text-[12.5px]">
            <span>حساب‌های فعال</span>
            <UserCheck className="w-4 h-4 text-[var(--tadbir-success-fg)]" />
          </div>
          <p className="text-[20px] font-semibold text-[var(--tadbir-success-fg)] tabular-nums mt-1.5">
            {formatPersianNumber(stats.active)} کاربر فعال
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-[var(--tadbir-text-secondary)] text-[12.5px]">
            <span>مجهز به ورود دو مرحله‌ای</span>
            <ShieldCheck className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums mt-1.5">
            {formatPersianNumber(stats.with2fa)} از {formatPersianNumber(stats.total)}
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-[var(--tadbir-text-secondary)] text-[12.5px]">
            <span>نشست‌های باز هم‌زمان</span>
            <CheckCircle2 className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-semibold text-[var(--tadbir-primary-text)] tabular-nums mt-1.5">
            {formatPersianNumber(stats.sessions)} دستگاه
          </p>
        </div>
      </section>

      {/* Filter Tabs + DataTable */}
      <div className="space-y-3">
        <AnimatedTabs
          layoutId="users-status-tabs"
          activeId={statusTab}
          onChange={(v) => setStatusTab(v as typeof statusTab)}
          tabs={[
            { id: 'all', label: 'همه کاربران', count: staffUsers.length },
            {
              id: 'active',
              label: 'فعال',
              count: staffUsers.filter((u) => u.status === 'active').length,
            },
            {
              id: 'inactive',
              label: 'غیرفعال',
              count: staffUsers.filter((u) => u.status === 'inactive').length,
            },
          ]}
        />

        <AdvancedDataTable
          data={filtered}
          columns={columns}
          getRowId={(u) => u.id}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="جستجو بر اساس نام، ایمیل، کد پرسنلی یا شعبه..."
          csvFilename="woodsy-staff-users.csv"
          onRowClick={(u) => navigate(`/settings/staff/${u.id}`)}
          bulkActions={[
            {
              id: 'activate',
              label: 'فعال‌سازی گروهی',
              variant: 'subtle',
              icon: <UserCheck className="w-3.5 h-3.5" />,
              onClick: (rows, clear) => {
                bulkUpdateStaffStatus(
                  rows.map((r) => r.id),
                  'active'
                );
                clear();
              },
            },
            {
              id: 'deactivate',
              label: 'غیرفعال‌سازی',
              variant: 'secondary',
              icon: <UserMinus className="w-3.5 h-3.5" />,
              onClick: (rows, clear) => {
                bulkUpdateStaffStatus(
                  rows.map((r) => r.id),
                  'inactive'
                );
                clear();
              },
            },
          ]}
          toolbarFilters={
            <div className="w-52">
              <CustomSelect
                size="sm"
                value={roleFilter}
                onChange={setRoleFilter}
                ariaLabel="فیلتر نقش کاربری"
                options={[{ value: 'all', label: 'همه نقش‌ها' }, ...roleSelectOptions]}
              />
            </div>
          }
          footerSummary={
            <span className="tabular-nums text-[var(--tadbir-text-secondary)]">
              نمایش {formatPersianNumber(filtered.length)} کاربر از {formatPersianNumber(staffUsers.length)}
            </span>
          }
        />
      </div>

      {/* Create Staff User Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="افزودن کاربر جدید به پنل مدیریت"
        subtitle="نقش سازمانی کاربر را از میان نقش‌های تعریف‌شده انتخاب کنید."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" type="submit" form="create-staff-form">
              ایجاد حساب کاربری
            </Button>
          </>
        }
      >
        <form id="create-staff-form" onSubmit={handleCreate} className="space-y-4">
          {error && (
            <div className="rounded-xl bg-[#FCEEEF] border border-[#F0D4D8] px-3.5 py-2.5 text-[12.5px] text-[var(--tadbir-error-fg)]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="نام و نام خانوادگی" htmlFor="stf-name" required>
              <Input
                id="stf-name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setError(null);
                }}
                placeholder="مثلاً: آرش کاظمی"
              />
            </Field>
            <Field label="نقش سازمانی" required>
              <CustomSelect
                value={roleId}
                onChange={setRoleId}
                options={roleSelectOptions}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="واحد / دپارتمان" htmlFor="stf-dept">
              <Input
                id="stf-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
            </Field>
            <Field label="شعبه / محل خدمت" htmlFor="stf-branch">
              <Input
                id="stf-branch"
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="ایمیل سازمانی" htmlFor="stf-email" required>
              <Input
                id="stf-email"
                dir="ltr"
                className="text-left"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                placeholder="name@woodsytoys.ir"
              />
            </Field>
            <Field label="شماره همراه" htmlFor="stf-phone">
              <Input
                id="stf-phone"
                dir="ltr"
                className="text-left tabular-nums"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09123456789"
              />
            </Field>
          </div>

          <Checkbox
            checked={twoFactorEnabled}
            onChange={setTwoFactorEnabled}
            label="الزام به احراز هویت دو مرحله‌ای (2FA) هنگام ورود"
          />

          <Field label="یادداشت مدیریتی (اختیاری)" htmlFor="stf-notes">
            <Textarea
              id="stf-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="شرح مسئولیت‌ها یا محدوده دسترسی..."
              className="min-h-[70px]"
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
