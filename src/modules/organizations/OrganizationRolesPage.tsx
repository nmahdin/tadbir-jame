import React, { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Check, KeyRound, Lock, Plus, ShieldCheck } from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { VERIFIED_PERMISSION_DESCRIPTORS } from '../../core/api/devFixtureAdapter';
import { hasVerifiedPermission, toPersianDigits } from '../../core/logic/platformRules';
import type { RoleDefinition } from '../../core/types';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanStatusBadge,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanBackendNotice, OceanDialog, OceanForbiddenState } from '../../shared/ocean-ui/OceanOverlays';

export const OrganizationRolesPage: React.FC = () => {
  const { organizationId } = useParams<{ organizationId: string }>();
  const { organizations, roles, isBackendConnected, runBackendAction } = useTadbir();

  const org = useMemo(
    () => organizations.find((o) => o.id === organizationId) ?? null,
    [organizations, organizationId]
  );

  const orgRoles = useMemo(() => roles.filter((r) => r.scope === 'organization'), [roles]);
  const orgPermissions = useMemo(
    () => VERIFIED_PERMISSION_DESCRIPTORS.filter((p) => p.scope === 'organization'),
    []
  );

  const [selectedRoleId, setSelectedRoleId] = useState<string>(orgRoles[0]?.id ?? '');
  const [createOpen, setCreateOpen] = useState(false);
  const [newRoleTitle, setNewRoleTitle] = useState('');
  const [newRolePerms, setNewRolePerms] = useState<string[]>(['organization.view']);

  if (!org) {
    return (
      <PageSurface>
        <OceanForbiddenState title="سازمان در دسترس نیست" />
      </PageSurface>
    );
  }

  const canViewRoles = hasVerifiedPermission(org.myPermissions, 'organization', 'organization.roles.view');
  const canManageRoles = hasVerifiedPermission(org.myPermissions, 'organization', 'organization.roles.manage');

  if (!canViewRoles) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به مشاهده نقش‌ها و مجوزهای سازمان مجاز نیست"
          permissionKey="organization.roles.view"
        />
      </PageSurface>
    );
  }

  const selectedRole: RoleDefinition | undefined =
    orgRoles.find((r) => r.id === selectedRoleId) ?? orgRoles[0];

  const groupedPermissions = useMemo(() => {
    const map = new Map<string, typeof orgPermissions>();
    for (const p of orgPermissions) {
      const list = map.get(p.group) ?? [];
      list.push(p);
      map.set(p.group, list);
    }
    return Array.from(map.entries());
  }, [orgPermissions]);

  const toggleNewPerm = (key: string) => {
    setNewRolePerms((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow={`مدیریت سازمان · ${org.name}`}
        title="نقش‌ها و مجوزهای سازمانی"
        subtitle="فقط مجوزهای محدوده همین سازمان (organization.*) در این صفحه قابل مشاهده و تعریف هستند؛ نقش‌های سراسری پلتفرم در این محیط قابل ویرایش نیستند."
        actions={
          canManageRoles ? (
            <OceanButton
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setCreateOpen(true)}
            >
              تعریف نقش سفارشی
            </OceanButton>
          ) : undefined
        }
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint={`GET /api/v1/organizations/${org.id}/roles`} compact />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Role Inventory List */}
        <div className="lg:col-span-4 space-y-2.5">
          {orgRoles.map((role) => {
            const active = selectedRole?.id === role.id;
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => setSelectedRoleId(role.id)}
                className={`w-full text-right rounded-[16px] p-4 border transition-colors duration-150 cursor-pointer space-y-1.5 ${
                  active
                    ? 'bg-[var(--ocean-primary-soft)] border-[var(--ocean-primary)]'
                    : 'bg-[var(--ocean-surface)] border-[var(--ocean-border)] hover:bg-[var(--ocean-panel)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[var(--ocean-primary)]" />
                    {role.title}
                  </span>
                  <OceanStatusBadge
                    tone={role.isBuiltIn ? 'neutral' : 'info'}
                    label={role.isBuiltIn ? 'سیستمی' : 'سفارشی'}
                  />
                </div>
                <p className="text-[12px] text-[var(--ocean-ink-muted)] leading-relaxed">
                  {role.description}
                </p>
                <div className="flex items-center justify-between text-[11.5px] text-[var(--ocean-ink-muted)] pt-1 tabular-nums">
                  <span>{toPersianDigits(role.permissions.length)} مجوز</span>
                  <span>{toPersianDigits(role.assignedCount)} عضو</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Permission Matrix for Selected Organization Role */}
        <OceanWidget className="lg:col-span-8 space-y-5">
          {selectedRole && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--ocean-border-subtle)]">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[16px] font-bold text-[var(--ocean-ink)]">
                      ماتریس مجوزهای «{selectedRole.title}»
                    </h2>
                    {selectedRole.isBuiltIn && (
                      <span className="inline-flex items-center gap-1 text-[11.5px] text-[var(--ocean-ink-muted)]">
                        <Lock className="w-3.5 h-3.5" />
                        نقش پایه (فقط‌خواندنی)
                      </span>
                    )}
                  </div>
                  <p dir="ltr" className="text-[11.5px] font-mono text-[var(--ocean-ink-muted)] text-right mt-0.5">
                    role_key: {selectedRole.key} · scope: organization
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {groupedPermissions.map(([group, perms]) => (
                  <div key={group} className="space-y-2">
                    <h3 className="text-[12.5px] font-semibold text-[var(--ocean-primary)] flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {group}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {perms.map((perm) => {
                        const granted = selectedRole.permissions.includes(perm.key);
                        return (
                          <OceanPanel
                            key={perm.key}
                            className={`p-3 flex items-start justify-between gap-2.5 ${
                              granted ? 'border-[var(--ocean-primary)]/40' : 'opacity-65'
                            }`}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-[12.5px] font-semibold text-[var(--ocean-ink)]">
                                {perm.label}
                              </p>
                              <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                                {perm.description}
                              </p>
                              <p dir="ltr" className="text-[10.5px] font-mono text-[var(--ocean-ink-muted)] text-right">
                                {perm.key}
                              </p>
                            </div>
                            <span
                              className={`w-6 h-6 rounded-[8px] flex items-center justify-center shrink-0 ${
                                granted
                                  ? 'bg-[#EBF7F2] text-[#146C4C] dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-[var(--ocean-surface)] text-[var(--ocean-ink-muted)] border border-[var(--ocean-border)]'
                              }`}
                              aria-label={granted ? 'دارای مجوز' : 'بدون مجوز'}
                            >
                              {granted ? <Check className="w-3.5 h-3.5" /> : '—'}
                            </span>
                          </OceanPanel>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </OceanWidget>
      </div>

      {/* Create Custom Organization Role Dialog */}
      <OceanDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="تعریف نقش سفارشی سازمان"
        description="تنها کلیدهای مجوز معتبر در سطح سازمان (organization.*) قابل انتخاب هستند."
        maxWidthClass="max-w-xl"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setCreateOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              disabled={!newRoleTitle.trim() || newRolePerms.length === 0}
              onClick={async () => {
                await runBackendAction({
                  method: 'POST',
                  endpoint: `/api/v1/organizations/${org.id}/roles`,
                  body: { title: newRoleTitle.trim(), permissions: newRolePerms },
                  operationLabelFa: `تعریف نقش سفارشی «${newRoleTitle.trim()}»`,
                });
                setCreateOpen(false);
              }}
            >
              ثبت نقش سفارشی
            </OceanButton>
          </>
        }
      >
        <div className="space-y-4">
          <OceanField label="عنوان نقش" htmlFor="custom-role-title" required>
            <OceanInput
              id="custom-role-title"
              value={newRoleTitle}
              onChange={(e) => setNewRoleTitle(e.target.value)}
              placeholder="مثلاً: ناظر مالی و قراردادها"
            />
          </OceanField>
          <div className="space-y-2">
            <p className="text-[12.5px] font-medium text-[var(--ocean-ink-secondary)]">
              انتخاب مجوزهای سازمانی ({toPersianDigits(newRolePerms.length)} مورد انتخاب‌شده)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pl-1">
              {orgPermissions.map((perm) => (
                <label
                  key={perm.key}
                  className="flex items-start gap-2 p-2.5 rounded-[12px] border border-[var(--ocean-border)] bg-[var(--ocean-panel)] cursor-pointer text-[12px]"
                >
                  <input
                    type="checkbox"
                    checked={newRolePerms.includes(perm.key)}
                    onChange={() => toggleNewPerm(perm.key)}
                    className="mt-0.5 accent-[#39677C]"
                  />
                  <span className="min-w-0">
                    <strong className="block text-[var(--ocean-ink)] font-medium">{perm.label}</strong>
                    <code dir="ltr" className="text-[10.5px] font-mono text-[var(--ocean-ink-muted)]">
                      {perm.key}
                    </code>
                  </span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </OceanDialog>
    </PageSurface>
  );
};
