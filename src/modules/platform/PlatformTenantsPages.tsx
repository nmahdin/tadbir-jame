import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Eye,
  Pencil,
  Plus,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { hasVerifiedPermission, toPersianDigits } from '../../core/logic/platformRules';
import type { Organization, PlatformUserRecord } from '../../core/types';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanDialog, OceanForbiddenState } from '../../shared/ocean-ui/OceanOverlays';
import { OceanColumn, OceanDataTable } from '../../shared/ocean-ui/OceanDataTable';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { PlatformFilterBar } from './PlatformFilterBar';

/* ==================== Platform Users Administration ==================== */

interface UserFormState {
  fullName: string;
  email: string;
  phone: string;
  jobTitle: string;
  roleLabel: string;
  personalPlan: string;
  mfaEnabled: boolean;
}

const EMPTY_USER_FORM: UserFormState = {
  fullName: '',
  email: '',
  phone: '',
  jobTitle: '',
  roleLabel: 'کاربر عادی',
  personalPlan: 'رایگان شخصی',
  mfaEnabled: false,
};

export const PlatformUsersPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    platformUsers,
    plans,
    createPlatformUser,
    updatePlatformUser,
  } = useTadbir();

  const canView =
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.users.view') ||
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.users.manage');
  const canManage = hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.users.manage');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [mfaFilter, setMfaFilter] = useState<'all' | 'enabled' | 'disabled'>('all');
  const [planFilter, setPlanFilter] = useState<string>('all');

  const [formModal, setFormModal] = useState<{ mode: 'create' | 'edit'; userId?: string } | null>(null);
  const [formState, setFormState] = useState<UserFormState>(EMPTY_USER_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const personalPlanNames = useMemo(() => {
    const names = Array.from(
      new Set([
        ...plans.filter((p) => p.targetOwner === 'personal').map((p) => p.name),
        ...platformUsers.map((u) => u.personalPlan),
      ])
    );
    return names.length > 0 ? names : ['رایگان شخصی', 'حرفه‌ای شخصی'];
  }, [plans, platformUsers]);

  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (mfaFilter !== 'all' ? 1 : 0) +
    (planFilter !== 'all' ? 1 : 0);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return platformUsers.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (mfaFilter === 'enabled' && !u.mfaEnabled) return false;
      if (mfaFilter === 'disabled' && u.mfaEnabled) return false;
      if (planFilter !== 'all' && u.personalPlan !== planFilter) return false;
      if (q) {
        const hay = `${u.fullName} ${u.email} ${u.phone ?? ''} ${u.personalPlan} ${u.roleLabel ?? ''} ${u.jobTitle ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [platformUsers, searchQuery, statusFilter, mfaFilter, planFilter]);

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

  const activeCount = platformUsers.filter((u) => u.status === 'active').length;
  const suspendedCount = platformUsers.filter((u) => u.status === 'suspended').length;
  const mfaCount = platformUsers.filter((u) => u.mfaEnabled).length;
  const mfaPercent = platformUsers.length > 0 ? Math.round((mfaCount / platformUsers.length) * 100) : 0;

  const openCreateModal = () => {
    setFormState({ ...EMPTY_USER_FORM, personalPlan: personalPlanNames[0] ?? 'رایگان شخصی' });
    setFormErrors({});
    setFormModal({ mode: 'create' });
  };

  const openEditModal = (target: PlatformUserRecord) => {
    setFormState({
      fullName: target.fullName,
      email: target.email,
      phone: target.phone && target.phone !== '—' ? target.phone : '',
      jobTitle: target.jobTitle ?? '',
      roleLabel: target.roleLabel ?? 'کاربر عادی',
      personalPlan: target.personalPlan,
      mfaEnabled: target.mfaEnabled,
    });
    setFormErrors({});
    setFormModal({ mode: 'edit', userId: target.id });
  };

  const handleSubmitForm = () => {
    const errs: Record<string, string> = {};
    if (formState.fullName.trim().length < 2) {
      errs.fullName = 'نام و نام خانوادگی باید حداقل ۲ کاراکتر باشد.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formState.email.trim())) {
      errs.email = 'نشانی ایمیل معتبر نیست.';
    }
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    if (formModal?.mode === 'create') {
      const res = createPlatformUser({
        fullName: formState.fullName,
        email: formState.email,
        phone: formState.phone,
        jobTitle: formState.jobTitle,
        roleLabel: formState.roleLabel,
        personalPlan: formState.personalPlan,
        mfaEnabled: formState.mfaEnabled,
      });
      if (!res.ok) {
        setFormErrors({ email: res.message });
        return;
      }
      setFormModal(null);
    } else if (formModal?.mode === 'edit' && formModal.userId) {
      updatePlatformUser(formModal.userId, {
        fullName: formState.fullName.trim(),
        email: formState.email.trim().toLowerCase(),
        phone: formState.phone.trim() || '—',
        jobTitle: formState.jobTitle.trim() || 'کاربر سامانه',
        roleLabel: formState.roleLabel,
        personalPlan: formState.personalPlan,
        mfaEnabled: formState.mfaEnabled,
      });
      setFormModal(null);
    }
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setMfaFilter('all');
    setPlanFilter('all');
  };

  const columns: OceanColumn<PlatformUserRecord>[] = [
    {
      id: 'name',
      label: 'کاربر',
      sortable: true,
      sortValue: (row) => row.fullName,
      render: (row) => (
        <div>
          <p className="font-semibold text-[var(--tadbir-text-primary)]">{row.fullName}</p>
          <p dir="ltr" className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)] text-right">
            {row.email}
          </p>
        </div>
      ),
    },
    {
      id: 'role',
      label: 'نقش و سمت',
      hideInSimple: true,
      groupValue: (row) => row.roleLabel ?? 'کاربر عادی',
      render: (row) => (
        <div>
          <p className="text-[12.5px] font-medium text-[var(--tadbir-text-primary)]">
            {row.roleLabel ?? 'کاربر عادی'}
          </p>
          {row.jobTitle && (
            <p className="text-[11px] text-[var(--tadbir-text-muted)]">{row.jobTitle}</p>
          )}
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
      label: 'تأیید دومرحله‌ای',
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
    {
      id: 'actions',
      label: 'عملیات',
      align: 'left',
      render: (row) => (
        <div
          className="inline-flex items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <OceanButton
            variant="ghost"
            size="xs"
            icon={<Eye className="w-3.5 h-3.5" />}
            onClick={() => navigate(`/platform/users/${row.id}`)}
          >
            مشاهده پرونده
          </OceanButton>
          {canManage && (
            <OceanButton
              variant="secondary"
              size="xs"
              icon={<Pencil className="w-3.5 h-3.5" />}
              onClick={() => openEditModal(row)}
            >
              ویرایش
            </OceanButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · کاربران"
        title="کاربران پلتفرم"
        subtitle="مدیریت حساب‌های کاربری، بررسی وضعیت تأیید دومرحله‌ای، مشاهده تاریخچه پرداخت‌ها، اشتراک‌ها، سازمان‌ها و تیکت‌های هر کاربر."
        actions={
          canManage ? (
            <OceanButton
              variant="primary"
              icon={<UserPlus className="w-4 h-4" />}
              onClick={openCreateModal}
            >
              افزودن کاربر جدید
            </OceanButton>
          ) : undefined
        }
      />

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>کل کاربران</span>
            <Users className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(platformUsers.length)}
          </p>
        </OceanWidget>
        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>حساب‌های فعال</span>
            <UserCheck className="w-4 h-4 text-[var(--tadbir-success-icon)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(activeCount)}
          </p>
        </OceanWidget>
        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>پوشش تأیید دومرحله‌ای</span>
            <ShieldCheck className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(mfaPercent)}٪
          </p>
        </OceanWidget>
        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>تعلیق‌شده</span>
            <UserX className="w-4 h-4 text-[var(--tadbir-error-icon)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(suspendedCount)}
          </p>
        </OceanWidget>
      </div>

      {/* Unified Search + Expandable Filter Bar */}
      <PlatformFilterBar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="جستجوی نام، ایمیل، شماره تماس، نقش یا طرح اشتراک..."
        activeFilterCount={activeFilterCount}
        onResetFilters={resetAllFilters}
      >
        <OceanField label="وضعیت حساب" htmlFor="puser-filter-status">
          <OceanSelect
            id="puser-filter-status"
            size="sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            options={[
              { value: 'all', label: 'همه وضعیت‌ها' },
              { value: 'active', label: 'فعال' },
              { value: 'suspended', label: 'تعلیق‌شده' },
            ]}
          />
        </OceanField>

        <OceanField label="تأیید دومرحله‌ای" htmlFor="puser-filter-mfa">
          <OceanSelect
            id="puser-filter-mfa"
            size="sm"
            value={mfaFilter}
            onChange={(e) => setMfaFilter(e.target.value as typeof mfaFilter)}
            options={[
              { value: 'all', label: 'همه کاربران' },
              { value: 'enabled', label: 'دارای تأیید دومرحله‌ای فعال' },
              { value: 'disabled', label: 'بدون تأیید دومرحله‌ای' },
            ]}
          />
        </OceanField>

        <OceanField label="طرح اشتراک شخصی" htmlFor="puser-filter-plan">
          <OceanSelect
            id="puser-filter-plan"
            size="sm"
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            options={[
              { value: 'all', label: 'همه طرح‌ها' },
              ...personalPlanNames.map((n) => ({ value: n, label: n })),
            ]}
          />
        </OceanField>
      </PlatformFilterBar>

      <OceanDataTable
        tableId="platform-users"
        rows={filteredUsers}
        columns={columns}
        totalUnfilteredCount={platformUsers.length}
        onResetFilters={resetAllFilters}
        onRowClick={(row) => navigate(`/platform/users/${row.id}`)}
      />

      {/* Lightweight Create / Quick Edit User Modal */}
      <OceanDialog
        open={Boolean(formModal)}
        onClose={() => setFormModal(null)}
        title={formModal?.mode === 'create' ? 'افزودن کاربر جدید به پلتفرم' : 'ویرایش سریع مشخصات کاربر'}
        description={
          formModal?.mode === 'create'
            ? 'حساب کاربری جدید ایجاد شده و بلافاصله در فهرست کاربران پلتفرم فعال می‌شود.'
            : 'مشخصات پایه حساب، نقش، طرح شخصی و وضعیت تأیید دومرحله‌ای کاربر را به‌روزرسانی کنید.'
        }
        maxWidthClass="max-w-xl"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setFormModal(null)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleSubmitForm}>
              {formModal?.mode === 'create' ? 'ثبت کاربر جدید' : 'ذخیره تغییرات'}
            </OceanButton>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <OceanField label="نام و نام خانوادگی" htmlFor="puser-name" required error={formErrors.fullName}>
              <OceanInput
                id="puser-name"
                value={formState.fullName}
                onChange={(e) => setFormState((s) => ({ ...s, fullName: e.target.value }))}
                placeholder="مثلاً: محمدرضا حسینی"
                hasError={Boolean(formErrors.fullName)}
              />
            </OceanField>
            <OceanField label="نشانی ایمیل" htmlFor="puser-email" required error={formErrors.email}>
              <OceanInput
                id="puser-email"
                type="email"
                dir="ltr"
                className="text-right"
                value={formState.email}
                onChange={(e) => setFormState((s) => ({ ...s, email: e.target.value }))}
                placeholder="name@company.ir"
                hasError={Boolean(formErrors.email)}
              />
            </OceanField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <OceanField label="شماره تماس" htmlFor="puser-phone">
              <OceanInput
                id="puser-phone"
                value={formState.phone}
                onChange={(e) => setFormState((s) => ({ ...s, phone: e.target.value }))}
                placeholder="۰۹۱۲۰۰۰۰۰۰۰"
              />
            </OceanField>
            <OceanField label="سمت شغلی" htmlFor="puser-job">
              <OceanInput
                id="puser-job"
                value={formState.jobTitle}
                onChange={(e) => setFormState((s) => ({ ...s, jobTitle: e.target.value }))}
                placeholder="مثلاً: مدیر محصول"
              />
            </OceanField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <OceanField label="نقش در پلتفرم" htmlFor="puser-role">
              <OceanSelect
                id="puser-role"
                value={formState.roleLabel}
                onChange={(e) => setFormState((s) => ({ ...s, roleLabel: e.target.value }))}
                options={[
                  { value: 'کاربر عادی', label: 'کاربر عادی' },
                  { value: 'مدیر سازمان', label: 'مدیر سازمان' },
                  { value: 'کارشناس پشتیبانی', label: 'کارشناس پشتیبانی' },
                  { value: 'مدیر ارشد پلتفرم', label: 'مدیر ارشد پلتفرم' },
                ]}
              />
            </OceanField>
            <OceanField label="طرح اشتراک شخصی" htmlFor="puser-plan">
              <OceanSelect
                id="puser-plan"
                value={formState.personalPlan}
                onChange={(e) => setFormState((s) => ({ ...s, personalPlan: e.target.value }))}
                options={personalPlanNames.map((n) => ({ value: n, label: n }))}
              />
            </OceanField>
          </div>

          <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/65 p-3.5">
            <ToggleSwitch
              checked={formState.mfaEnabled}
              onChange={(next) => setFormState((s) => ({ ...s, mfaEnabled: next }))}
              label="تأیید دومرحله‌ای فعال باشد"
              description="امنیت ورود حساب کاربری با کد یک‌بارمصرف محافظت می‌شود."
            />
          </div>
        </div>
      </OceanDialog>
    </PageSurface>
  );
};

/* ==================== Platform Organizations Administration ==================== */

interface OrgFormState {
  name: string;
  slug: string;
  description: string;
  subscriptionPlanCode: string;
}

const EMPTY_ORG_FORM: OrgFormState = {
  name: '',
  slug: '',
  description: '',
  subscriptionPlanCode: 'ORG_FREE',
};

export const PlatformOrganizationsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    organizations,
    subscriptions,
    plans,
    createOrganization,
    updatePlatformOrganization,
  } = useTadbir();

  const canView =
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.organizations.view') ||
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.organizations.manage');
  const canManage = hasVerifiedPermission(
    user.platformPermissions,
    'platform',
    'platform.organizations.manage'
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [quotaFilter, setQuotaFilter] = useState<'all' | 'within' | 'over_quota'>('all');

  const [formModal, setFormModal] = useState<{ mode: 'create' | 'edit'; orgId?: string } | null>(null);
  const [formState, setFormState] = useState<OrgFormState>(EMPTY_ORG_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const orgPlans = useMemo(() => {
    const seen = new Set<string>();
    return plans.filter((p) => {
      if (p.targetOwner !== 'organization') return false;
      if (seen.has(p.code)) return false;
      seen.add(p.code);
      return true;
    });
  }, [plans]);

  const orgPlanNames = useMemo(() => {
    return Array.from(new Set(organizations.map((o) => o.subscriptionPlanName)));
  }, [organizations]);

  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (planFilter !== 'all' ? 1 : 0) +
    (quotaFilter !== 'all' ? 1 : 0);

  const filteredOrgs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return organizations.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (planFilter !== 'all' && o.subscriptionPlanName !== planFilter) return false;
      if (quotaFilter !== 'all') {
        const sub = subscriptions.find((s) => s.ownerType === 'organization' && s.ownerId === o.id);
        const isOver = Boolean(sub?.isOverQuota);
        if (quotaFilter === 'over_quota' && !isOver) return false;
        if (quotaFilter === 'within' && isOver) return false;
      }
      if (q) {
        const hay = `${o.name} ${o.slug} ${o.subscriptionPlanName} ${o.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [organizations, subscriptions, searchQuery, statusFilter, planFilter, quotaFilter]);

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

  const activeCount = organizations.filter((o) => o.status === 'active').length;
  const totalWorkspaces = organizations.reduce((acc, o) => acc + o.workspaceCount, 0);
  const totalMembers = organizations.reduce((acc, o) => acc + o.memberCount, 0);

  const openCreateModal = () => {
    setFormState(EMPTY_ORG_FORM);
    setFormErrors({});
    setFormModal({ mode: 'create' });
  };

  const openEditModal = (org: Organization) => {
    const sub = subscriptions.find((s) => s.ownerType === 'organization' && s.ownerId === org.id);
    setFormState({
      name: org.name,
      slug: org.slug,
      description: org.description,
      subscriptionPlanCode:
        sub?.planCode ??
        orgPlans.find((p) => p.name === org.subscriptionPlanName)?.code ??
        orgPlans[0]?.code ??
        'ORG_FREE',
    });
    setFormErrors({});
    setFormModal({ mode: 'edit', orgId: org.id });
  };

  const handleSubmitForm = () => {
    const errs: Record<string, string> = {};
    if (formState.name.trim().length < 3) {
      errs.name = 'نام سازمان باید حداقل ۳ کاراکتر باشد.';
    }
    if (!/^[a-z0-9-]{3,40}$/.test(formState.slug.trim().toLowerCase())) {
      errs.slug = 'شناسه یکتا باید ۳ تا ۴۰ کاراکتر حروف انگلیسی کوچک، عدد یا خط تیره باشد.';
    }
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    if (formModal?.mode === 'create') {
      const res = createOrganization({
        name: formState.name,
        slug: formState.slug,
        description: formState.description,
      });
      if (!res.ok) {
        setFormErrors({ slug: res.message });
        return;
      }
      setFormModal(null);
    } else if (formModal?.mode === 'edit' && formModal.orgId) {
      updatePlatformOrganization(formModal.orgId, {
        name: formState.name,
        slug: formState.slug,
        description: formState.description,
        subscriptionPlanCode: formState.subscriptionPlanCode,
      });
      setFormModal(null);
    }
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setPlanFilter('all');
    setQuotaFilter('all');
  };

  const columns: OceanColumn<Organization>[] = [
    {
      id: 'name',
      label: 'سازمان',
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div>
          <p className="font-semibold text-[var(--tadbir-text-primary)]">{row.name}</p>
          <p dir="ltr" className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)] text-right">
            /{row.slug}
          </p>
        </div>
      ),
    },
    {
      id: 'plan',
      label: 'اشتراک فعال',
      groupValue: (row) => row.subscriptionPlanName,
      render: (row) => <span className="font-medium">{row.subscriptionPlanName}</span>,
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
      id: 'quota',
      label: 'وضعیت سهمیه',
      hideInSimple: true,
      render: (row) => {
        const sub = subscriptions.find((s) => s.ownerType === 'organization' && s.ownerId === row.id);
        return (
          <OceanStatusBadge
            tone={sub?.isOverQuota ? 'danger' : 'success'}
            label={sub?.isOverQuota ? 'عبور از سهمیه' : 'در محدوده مجاز'}
          />
        );
      },
    },
    {
      id: 'created',
      label: 'تاریخ ایجاد',
      hideInSimple: true,
      render: (row) => <span className="text-[12px] text-[var(--tadbir-text-muted)]">{row.createdAtJalali}</span>,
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
    {
      id: 'actions',
      label: 'عملیات',
      align: 'left',
      render: (row) => (
        <div
          className="inline-flex items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <OceanButton
            variant="ghost"
            size="xs"
            icon={<Eye className="w-3.5 h-3.5" />}
            onClick={() => navigate(`/platform/organizations/${row.id}`)}
          >
            مشاهده جزئیات
          </OceanButton>
          {canManage && (
            <OceanButton
              variant="secondary"
              size="xs"
              icon={<Pencil className="w-3.5 h-3.5" />}
              onClick={() => openEditModal(row)}
            >
              ویرایش
            </OceanButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · سازمان‌ها"
        title="مدیریت سازمان‌های پلتفرم"
        subtitle="پایش وضعیت سازمان‌ها، اعضا و نقش‌ها، اشتراک‌های متصل، مصرف منابع و تاریخچه پرداخت‌ها بدون تداخل با محیط داخلی سازمان."
        actions={
          canManage ? (
            <OceanButton
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={openCreateModal}
            >
              ثبت سازمان جدید
            </OceanButton>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>کل سازمان‌ها</span>
            <Building2 className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(organizations.length)}
          </p>
        </OceanWidget>
        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>سازمان‌های فعال</span>
            <ShieldCheck className="w-4 h-4 text-[var(--tadbir-success-icon)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(activeCount)}
          </p>
        </OceanWidget>
        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>مجموع فضاهای کاری</span>
            <Building2 className="w-4 h-4 text-[var(--tadbir-text-muted)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(totalWorkspaces)}
          </p>
        </OceanWidget>
        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>مجموع اعضای سازمانی</span>
            <Users className="w-4 h-4 text-[var(--tadbir-text-muted)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(totalMembers)}
          </p>
        </OceanWidget>
      </div>

      {/* Unified Search + Expandable Filter Bar */}
      <PlatformFilterBar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="جستجوی نام سازمان، شناسه یکتا یا طرح اشتراک..."
        activeFilterCount={activeFilterCount}
        onResetFilters={resetAllFilters}
      >
        <OceanField label="وضعیت سازمان" htmlFor="porg-filter-status">
          <OceanSelect
            id="porg-filter-status"
            size="sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            options={[
              { value: 'all', label: 'همه وضعیت‌ها' },
              { value: 'active', label: 'فعال' },
              { value: 'suspended', label: 'تعلیق‌شده' },
            ]}
          />
        </OceanField>

        <OceanField label="طرح اشتراک" htmlFor="porg-filter-plan">
          <OceanSelect
            id="porg-filter-plan"
            size="sm"
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            options={[
              { value: 'all', label: 'همه طرح‌ها' },
              ...orgPlanNames.map((name) => ({ value: name, label: name })),
            ]}
          />
        </OceanField>

        <OceanField label="وضعیت سهمیه منابع" htmlFor="porg-filter-quota">
          <OceanSelect
            id="porg-filter-quota"
            size="sm"
            value={quotaFilter}
            onChange={(e) => setQuotaFilter(e.target.value as typeof quotaFilter)}
            options={[
              { value: 'all', label: 'همه سازمان‌ها' },
              { value: 'within', label: 'در محدوده مجاز' },
              { value: 'over_quota', label: 'عبور از سهمیه' },
            ]}
          />
        </OceanField>
      </PlatformFilterBar>

      <OceanDataTable
        tableId="platform-organizations"
        rows={filteredOrgs}
        columns={columns}
        totalUnfilteredCount={organizations.length}
        onResetFilters={resetAllFilters}
        onRowClick={(row) => navigate(`/platform/organizations/${row.id}`)}
      />

      {/* Lightweight Create / Edit Organization Modal */}
      <OceanDialog
        open={Boolean(formModal)}
        onClose={() => setFormModal(null)}
        title={formModal?.mode === 'create' ? 'ثبت سازمان جدید' : 'ویرایش مشخصات سازمان'}
        description={
          formModal?.mode === 'create'
            ? 'سازمان جدید همراه با یک فضای کاری پیش‌فرض روی طرح رایگان سازمانی ایجاد می‌شود.'
            : 'نام، شناسه یکتا، طرح اشتراک و توضیحات سازمان را به‌روزرسانی کنید.'
        }
        maxWidthClass="max-w-xl"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setFormModal(null)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleSubmitForm}>
              {formModal?.mode === 'create' ? 'ایجاد سازمان' : 'ذخیره تغییرات'}
            </OceanButton>
          </>
        }
      >
        <div className="space-y-4">
          <OceanField label="نام سازمان" htmlFor="porg-name" required error={formErrors.name}>
            <OceanInput
              id="porg-name"
              value={formState.name}
              onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
              placeholder="مثلاً: گروه مهندسی افق"
              hasError={Boolean(formErrors.name)}
            />
          </OceanField>

          <OceanField
            label="شناسه یکتا"
            htmlFor="porg-slug"
            required
            hint="فقط حروف انگلیسی کوچک، عدد و خط تیره"
            error={formErrors.slug}
          >
            <OceanInput
              id="porg-slug"
              dir="ltr"
              className="text-right font-mono"
              value={formState.slug}
              onChange={(e) => setFormState((s) => ({ ...s, slug: e.target.value }))}
              placeholder="ofogh-group"
              hasError={Boolean(formErrors.slug)}
            />
          </OceanField>

          {formModal?.mode === 'edit' && orgPlans.length > 0 && (
            <OceanField label="طرح اشتراک سازمان" htmlFor="porg-plan">
              <OceanSelect
                id="porg-plan"
                value={formState.subscriptionPlanCode}
                onChange={(e) => setFormState((s) => ({ ...s, subscriptionPlanCode: e.target.value }))}
                options={orgPlans.map((p) => ({ value: p.code, label: p.name }))}
              />
            </OceanField>
          )}

          <OceanField label="توضیحات سازمان" htmlFor="porg-desc">
            <OceanTextarea
              id="porg-desc"
              rows={3}
              value={formState.description}
              onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
              placeholder="شرح کوتاهی از فعالیت و تیم سازمان..."
            />
          </OceanField>
        </div>
      </OceanDialog>
    </PageSurface>
  );
};
