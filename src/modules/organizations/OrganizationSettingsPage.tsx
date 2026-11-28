import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CreditCard, Layers, Save } from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { hasVerifiedPermission, toPersianDigits } from '../../core/logic/platformRules';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanTextarea,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanBackendNotice, OceanForbiddenState } from '../../shared/ocean-ui/OceanOverlays';

export const OrganizationSettingsPage: React.FC = () => {
  const { organizationId } = useParams<{ organizationId: string }>();
  const navigate = useNavigate();
  const { organizations, workspaces, isBackendConnected, runBackendAction } = useTadbir();

  const org = useMemo(
    () => organizations.find((o) => o.id === organizationId) ?? null,
    [organizations, organizationId]
  );

  const [name, setName] = useState(org?.name ?? '');
  const [description, setDescription] = useState(org?.description ?? '');

  if (!org) {
    return (
      <PageSurface>
        <OceanForbiddenState title="سازمان یافت نشد" />
      </PageSurface>
    );
  }

  const canManageSettings = hasVerifiedPermission(
    org.myPermissions,
    'organization',
    'organization.settings.manage'
  );
  const canViewBilling = hasVerifiedPermission(
    org.myPermissions,
    'organization',
    'organization.billing.view'
  );

  const orgWorkspaces = workspaces.filter((w) => w.ownerType === 'organization' && w.ownerId === org.id);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await runBackendAction({
      method: 'PATCH',
      endpoint: `/api/v1/organizations/${org.id}`,
      body: { name: name.trim(), description: description.trim() },
      operationLabelFa: 'ذخیره مشخصات عمومی سازمان',
    });
  };

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow={`مدیریت سازمان · ${org.name}`}
        title="تنظیمات سازمان"
        subtitle="ویرایش مشخصات عمومی سازمان، مرور وضعیت پیکربندی ماژول‌ها و دسترسی به اشتراک سازمانی."
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint={`PATCH /api/v1/organizations/${org.id}`} compact />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <OceanWidget className="lg:col-span-7 space-y-4">
          <h2 className="text-[15px] font-bold text-[var(--ocean-ink)]">مشخصات عمومی سازمان</h2>
          <form onSubmit={handleSave} className="space-y-4">
            <OceanField label="نام سازمان" htmlFor="org-edit-name" required>
              <OceanInput
                id="org-edit-name"
                value={name}
                disabled={!canManageSettings}
                onChange={(e) => setName(e.target.value)}
              />
            </OceanField>
            <OceanField
              label="شناسه یکتای نشانی (Slug)"
              htmlFor="org-edit-slug"
              hint="تغییر شناسه یکتا نیازمند هماهنگی بک‌اند و بررسی تداخل نشانی‌ها است."
            >
              <OceanInput id="org-edit-slug" dir="ltr" value={org.slug} disabled />
            </OceanField>
            <OceanField label="توضیحات سازمان" htmlFor="org-edit-desc">
              <OceanTextarea
                id="org-edit-desc"
                rows={3}
                disabled={!canManageSettings}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </OceanField>
            {canManageSettings ? (
              <OceanButton type="submit" variant="primary" icon={<Save className="w-4 h-4" />}>
                ذخیره تغییرات سازمان
              </OceanButton>
            ) : (
              <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                نقش فعلی شما (<code>{org.myRoleTitle}</code>) مجوز <code>organization.settings.manage</code> را ندارد.
              </p>
            )}
          </form>
        </OceanWidget>

        <div className="lg:col-span-5 space-y-5">
          <OceanWidget className="space-y-3">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[var(--ocean-primary)]" />
              <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">پیکربندی ماژول‌ها در فضاهای کاری</h2>
            </div>
            <p className="text-[12.5px] text-[var(--ocean-ink-muted)] leading-relaxed">
              مجاز بودن ماژول‌ها توسط اشتراک سازمان تعیین می‌شود، اما فعال‌سازی عملیاتی هر ماژول در سطح هر فضای کاری به‌صورت مستقل انجام می‌گیرد.
            </p>
            <div className="space-y-2">
              {orgWorkspaces.map((ws) => (
                <OceanPanel key={ws.id} className="flex items-center justify-between gap-2 py-2.5 px-3">
                  <span className="text-[12.5px] font-medium text-[var(--ocean-ink)]">{ws.name}</span>
                  <span className="text-[11.5px] text-[var(--ocean-ink-muted)] tabular-nums">
                    {toPersianDigits(ws.activatedModuleKeys.length)} از {toPersianDigits(ws.entitledModuleKeys.length)} ماژول فعال
                  </span>
                </OceanPanel>
              ))}
            </div>
            <OceanButton
              variant="secondary"
              size="sm"
              onClick={() => navigate(`/organizations/${org.id}/workspaces`)}
            >
              مدیریت فضاهای کاری سازمان
            </OceanButton>
          </OceanWidget>

          {canViewBilling && (
            <OceanWidget className="space-y-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[var(--ocean-primary)]" />
                <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">اشتراک و امور مالی سازمان</h2>
              </div>
              <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">
                طرح فعلی: <strong className="text-[var(--ocean-ink)]">{org.subscriptionPlanName}</strong>
              </p>
              <OceanButton
                variant="secondary"
                size="sm"
                onClick={() => navigate(`/organizations/${org.id}/billing`)}
              >
                ورود به بخش اشتراک و مالی سازمان
              </OceanButton>
            </OceanWidget>
          )}
        </div>
      </div>
    </PageSurface>
  );
};
