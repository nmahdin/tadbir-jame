import React, { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Check, KeyRound, Lock, Plus, ShieldCheck } from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { VERIFIED_PERMISSION_DESCRIPTORS } from '../../core/api/devFixtureAdapter';
import { hasVerifiedPermission, toPersianDigits } from '../../core/logic/platformRules';
import type { RoleDefinition } from '../../core/types';
import {
  OceanButton,
  OceanCheckbox,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanStatusBadge,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanDialog, OceanForbiddenState } from '../../shared/ocean-ui/OceanOverlays';

export const OrganizationRolesPage: React.FC = () => {
  const { organizationId } = useParams<{ organizationId: string }>();
  const { organizations, roles, runBackendAction } = useTadbir();

  const org = useMemo(
    () => organizations.find((o) => o.id === organizationId) ?? null,
    [organizations, organizationId]
  );

  const orgRoles = useMemo(() => roles.filter((r) => r.scope === 'organization'), [roles]);
  const orgPermissions = useMemo(
    () => VERIFIED_PERMISSION_DESCRIPTORS.filter((p) => p.scope === 'organization'),
    []
  );

  const groupedPermissions = useMemo(() => {
    const map = new Map<string, typeof orgPermissions>();
    for (const p of orgPermissions) {
      const list = map.get(p.group) ?? [];
      list.push(p);
      map.set(p.group, list);
    }
    return Array.from(map.entries());
  }, [orgPermissions]);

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
        subtitle="تعریف و بررسی سطوح دسترسی اعضای این سازمان در بخش‌های اعضا، فضاهای کاری، اشتراک و تنظیمات."
        actions={
          canManageRoles ? (
            <OceanButton
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setCreateOpen(true)}
            >
              تعریف نقش سفارشی
            </OceanButton>
          ) : undefined
        }
      />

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
                    ? 'bg-[var(--tadbir-surface)] border-[var(--tadbir-primary)] ring-1 ring-[var(--tadbir-primary)]/20 shadow-[var(--tadbir-shadow-card)]'
                    : 'bg-white dark:bg-[var(--tadbir-surface)] border-[var(--tadbir-border-subtle)] hover:bg-[var(--tadbir-surface-hover)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-bold text-[var(--tadbir-text-primary)] flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                    {role.title}
                  </span>
                  <OceanStatusBadge
                    tone={role.isBuiltIn ? 'neutral' : 'info'}
                    label={role.isBuiltIn ? 'سیستمی' : 'سفارشی'}
                  />
                </div>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] leading-relaxed">
                  {role.description}
                </p>
                <div className="flex items-center justify-between text-[11.5px] text-[var(--tadbir-text-muted)] pt-1 tabular-nums">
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
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--tadbir-border-subtle)]">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-[16px] font-bold text-[var(--tadbir-text-primary)]">
                      ماتریس مجوزهای «{selectedRole.title}»
                    </h2>
                    {selectedRole.isBuiltIn && (
                      <span className="inline-flex items-center gap-1 text-[11.5px] text-[var(--tadbir-text-muted)]">
                        <Lock className="w-3.5 h-3.5" />
                        نقش پایه (فقط‌خواندنی)
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">
                    {selectedRole.description}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {groupedPermissions.map(([group, perms]) => (
                  <div key={group} className="space-y-2">
                    <h3 className="text-[12.5px] font-semibold text-[var(--tadbir-primary-text)] flex items-center gap-1.5">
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
                              granted ? 'border-[var(--tadbir-primary)]/40' : 'opacity-65'
                            }`}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-[12.5px] font-semibold text-[var(--tadbir-text-primary)]">
                                {perm.label}
                              </p>
                              <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                                {perm.description}
                              </p>
                            </div>
                            <span
                              className={`w-6 h-6 rounded-[8px] flex items-center justify-center shrink-0 ${
                                granted
                                  ? 'bg-[var(--tadbir-success-bg)] text-[var(--tadbir-success-fg)]'
                                  : 'bg-[var(--tadbir-surface-subtle)] text-[var(--tadbir-text-muted)] border border-[var(--tadbir-border-subtle)]'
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
        description="مجوزهای مورد نیاز این نقش را در سطح سازمان انتخاب کنید."
        maxWidthClass="max-w-xl"
        footer={
          <>
            <OceanButton variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              size="sm"
              disabled={!newRoleTitle.trim() || newRolePerms.length === 0}
              onClick={async () => {
                await runBackendAction({
                  method: 'POST',
                  endpoint: `/api/v1/organizations/${org.id}/roles`,
                  body: { title: newRoleTitle.trim(), permissions: newRolePerms },
                  operationLabelFa: `تعریف نقش سفارشی «${newRoleTitle.trim()}»`,
                });
                setNewRoleTitle('');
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
            <p className="text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">
              انتخاب مجوزهای سازمانی ({toPersianDigits(newRolePerms.length)} مورد انتخاب‌شده)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pl-1">
              {orgPermissions.map((perm) => (
                <div
                  key={perm.key}
                  className="p-2.5 rounded-[12px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/50"
                >
                  <OceanCheckbox
                    checked={newRolePerms.includes(perm.key)}
                    onChange={() => toggleNewPerm(perm.key)}
                    label={perm.label}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </OceanDialog>
    </PageSurface>
  );
};
