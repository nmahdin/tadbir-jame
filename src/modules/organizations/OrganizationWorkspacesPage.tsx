import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  FolderKanban,
  HardDrive,
  Layers,
  Plus,
  Settings,
  Users,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { FREE_PLAN_LIMITS, toPersianDigits } from '../../core/logic/platformRules';
import type { Workspace } from '../../core/types';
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
import { OceanFilterBar } from '../../shared/ocean-ui/OceanFilterBar';
import { OceanTable, type OceanColumn } from '../../shared/ocean-ui/OceanTable';
import { OceanDialog, OceanForbiddenState } from '../../shared/ocean-ui/OceanOverlays';

export const OrganizationWorkspacesPage: React.FC = () => {
  const { organizationId } = useParams<{ organizationId: string }>();
  const navigate = useNavigate();
  const {
    organizations,
    workspaces,
    subscriptions,
    plans,
    switchEnvironment,
    createWorkspace,
  } = useTadbir();

  const org = useMemo(
    () => organizations.find((o) => o.id === organizationId) ?? null,
    [organizations, organizationId]
  );

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Workspace['status']>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const orgWorkspaces = useMemo(
    () =>
      org
        ? workspaces.filter((w) => w.ownerType === 'organization' && w.ownerId === org.id)
        : [],
    [workspaces, org]
  );

  const filteredWorkspaces = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orgWorkspaces.filter((ws) => {
      if (statusFilter !== 'all' && ws.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ws.name.toLowerCase().includes(q) ||
        ws.description.toLowerCase().includes(q)
      );
    });
  }, [orgWorkspaces, query, statusFilter]);

  if (!org) {
    return (
      <PageSurface>
        <OceanForbiddenState title="سازمان در دسترس نیست" />
      </PageSurface>
    );
  }

  const orgSub = subscriptions.find((s) => s.ownerType === 'organization' && s.ownerId === org.id);
  const planSpec = plans.find((p) => p.code === orgSub?.planCode);
  const workspaceLimit = planSpec?.limits.workspaces ?? FREE_PLAN_LIMITS.organization.workspaces;
  const totalMembersInWs = orgWorkspaces.reduce((acc, w) => acc + w.memberCount, 0);
  const totalStorageMb = orgWorkspaces.reduce((acc, w) => acc + (w.storageUsedMb ?? 0), 0);
  const activeCount = orgWorkspaces.filter((w) => w.status === 'active').length;

  const handleEnterWorkspace = (ws: Workspace) => {
    const res = switchEnvironment({
      targetShell: 'workspace',
      targetWorkspaceId: ws.id,
    });
    if (res.allowed) {
      navigate(res.redirectPath);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 2) {
      setFormError('نام فضای کاری باید حداقل ۲ کاراکتر باشد.');
      return;
    }
    const res = createWorkspace({
      name: newName.trim(),
      description: newDescription.trim() || `فضای کاری تیمی در سازمان ${org.name}`,
      ownerType: 'organization',
      ownerId: org.id,
    });
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    setFormError(null);
    setNewName('');
    setNewDescription('');
    setCreateOpen(false);
  };

  const columns: OceanColumn<Workspace>[] = [
    {
      key: 'name',
      header: 'نام فضای کاری',
      render: (ws) => (
        <div className="space-y-0.5 min-w-[200px]">
          <p className="font-semibold text-[var(--tadbir-text-primary)]">{ws.name}</p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] line-clamp-1">
            {ws.description}
          </p>
        </div>
      ),
    },
    {
      key: 'modules',
      header: 'ماژول‌های فعال',
      render: (ws) => (
        <span className="text-[12.5px] text-[var(--tadbir-text-secondary)] tabular-nums whitespace-nowrap">
          {toPersianDigits(ws.activatedModuleKeys.length)} از{' '}
          {toPersianDigits(ws.entitledModuleKeys.length)} ماژول
        </span>
      ),
    },
    {
      key: 'members',
      header: 'اعضا و پروژه‌ها',
      render: (ws) => (
        <div className="flex items-center gap-3 text-[12px] text-[var(--tadbir-text-secondary)] tabular-nums whitespace-nowrap">
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)] shrink-0" />
            {toPersianDigits(ws.memberCount)} عضو
          </span>
          <span className="inline-flex items-center gap-1">
            <FolderKanban className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)] shrink-0" />
            {toPersianDigits(ws.activeProjectsCount ?? 0)} پروژه
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'وضعیت',
      render: (ws) =>
        ws.status === 'active' ? (
          <OceanStatusBadge tone="success" label="فعال" />
        ) : ws.status === 'read_only_over_quota' ? (
          <OceanStatusBadge tone="danger" label="عبور از سهمیه" />
        ) : (
          <OceanStatusBadge tone="neutral" label="بایگانی‌شده" />
        ),
    },
    {
      key: 'lastActivity',
      header: 'آخرین فعالیت',
      render: (ws) => (
        <span className="text-[12px] text-[var(--tadbir-text-muted)]">{ws.lastActivityJalali}</span>
      ),
    },
    {
      key: 'actions',
      header: 'اقدامات',
      align: 'end',
      render: (ws) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <OceanButton
            variant="secondary"
            size="xs"
            icon={<Settings className="w-3.5 h-3.5" />}
            onClick={() => navigate(`/workspaces/${ws.id}`)}
          >
            ماژول‌ها و تنظیمات
          </OceanButton>
          <OceanButton
            variant="primary"
            size="xs"
            icon={<ArrowLeft className="w-3.5 h-3.5" />}
            onClick={() => handleEnterWorkspace(ws)}
          >
            ورود به فضا
          </OceanButton>
        </div>
      ),
    },
  ];

  const activeFilterCount = statusFilter !== 'all' ? 1 : 0;

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow={`مدیریت سازمان · ${org.name}`}
        title="فضاهای کاری سازمان"
        subtitle="مدیریت فضاهای کاری زیرمجموعه این سازمان، سهمیه مجاز طرح، ماژول‌های فعال هر تیم و ورود سریع به محیط کاری."
        actions={
          <OceanButton
            variant="primary"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            disabled={orgWorkspaces.length >= workspaceLimit}
            onClick={() => setCreateOpen(true)}
          >
            ایجاد فضای کاری جدید
          </OceanButton>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>فضاهای کاری ایجادشده</span>
            <Layers className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(orgWorkspaces.length)} از {toPersianDigits(workspaceLimit)} فضا
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            سهمیه طرح {org.subscriptionPlanName}
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>فضاهای فعال</span>
            <CheckCircle2 className="w-4 h-4 text-[var(--tadbir-success-fg)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(activeCount)} فضای فعال
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">آماده عملیات روزانه تیم‌ها</p>
        </OceanWidget>

        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>مجموع تخصیص اعضا</span>
            <Users className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(totalMembersInWs)} عضویت
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">در سطح کل فضاهای سازمان</p>
        </OceanWidget>

        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>حجم مصرفی کل</span>
            <HardDrive className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(totalStorageMb)} مگابایت
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">مجموع فایل‌ها و اسناد فضاها</p>
        </OceanWidget>
      </div>

      <OceanFilterBar
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="جستجو بر اساس نام یا توضیحات فضای کاری..."
        activeFilterCount={activeFilterCount}
        onResetFilters={() => setStatusFilter('all')}
        filterColumns={2}
      >
        <OceanField label="وضعیت فضای کاری">
          <OceanSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | Workspace['status'])}
            options={[
              { value: 'all', label: 'همه وضعیت‌ها' },
              { value: 'active', label: 'فعال' },
              { value: 'read_only_over_quota', label: 'عبور از سهمیه' },
              { value: 'archived', label: 'بایگانی‌شده' },
            ]}
          />
        </OceanField>
      </OceanFilterBar>

      <OceanTable
        data={filteredWorkspaces}
        columns={columns}
        keyExtractor={(ws) => ws.id}
        onRowClick={handleEnterWorkspace}
        emptyTitle="فضای کاری یافت نشد"
        emptyDescription="فیلتر جستجو را تغییر دهید یا یک فضای کاری جدید برای تیم‌های سازمان ایجاد کنید."
      />

      <OceanDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ایجاد فضای کاری جدید در سازمان"
        description={`فضای کاری جدید تحت مالکیت «${org.name}» ایجاد می‌شود و سهمیه آن از اشتراک سازمان محاسبه می‌گردد.`}
        footer={
          <>
            <OceanButton variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" size="sm" type="submit" form="create-org-ws-form">
              ایجاد فضای کاری
            </OceanButton>
          </>
        }
      >
        <form id="create-org-ws-form" onSubmit={handleCreateSubmit} className="space-y-4">
          <OceanField label="نام فضای کاری" required>
            <OceanInput
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="مثلاً: واحد بازاریابی و رشد"
            />
          </OceanField>
          <OceanField label="توضیحات کوتاه">
            <OceanTextarea
              rows={3}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="هدف و تیم‌های استفاده‌کننده از این فضای کاری..."
            />
          </OceanField>
          {formError && (
            <p className="text-[12px] text-[var(--tadbir-error-fg)] bg-[var(--tadbir-error-bg)] px-3 py-2 rounded-[10px]">
              {formError}
            </p>
          )}
        </form>
      </OceanDialog>
    </PageSurface>
  );
};
