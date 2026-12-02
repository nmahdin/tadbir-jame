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
import { OceanForbiddenState } from '../../shared/ocean-ui/OceanOverlays';

export const OrganizationSettingsPage: React.FC = () => {
  const { organizationId } = useParams<{ organizationId: string }>();
  const navigate = useNavigate();
  const { organizations, workspaces, updatePlatformOrganization } = useTadbir();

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

  const orgWorkspaces = workspaces.filter(
    (w) => w.ownerType === 'organization' && w.ownerId === org.id
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageSettings || name.trim().length < 2) return;
    updatePlatformOrganization(org.id, {
      name: name.trim(),
      slug: org.slug,
      description: description.trim(),
    });
  };

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow={`مدیریت سازمان · ${org.name}`}
        title="تنظیمات سازمان"
        subtitle="ویرایش مشخصات عمومی سازمان، مرور پیکربندی فضاهای کاری و مدیریت اشتراک سازمانی."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <OceanWidget className="lg:col-span-7 space-y-4">
          <h2 className="text-[15px] font-bold text-[var(--tadbir-text-primary)]">
            مشخصات عمومی سازمان
          </h2>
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
              label="شناسه یکتای نشانی"
              htmlFor="org-edit-slug"
              hint="شناسه یکتای سازمان برای حفظ پایداری لینک‌ها ثابت نگه داشته می‌شود."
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
              <OceanButton type="submit" variant="primary" size="sm" icon={<Save className="w-4 h-4" />}>
                ذخیره تغییرات سازمان
              </OceanButton>
            ) : (
              <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                نقش فعلی شما ({org.myRoleTitle}) مجوز ویرایش تنظیمات سازمان را ندارد.
              </p>
            )}
          </form>
        </OceanWidget>

        <div className="lg:col-span-5 space-y-5">
          <OceanWidget className="space-y-3">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              <h2 className="text-[14.5px] font-bold text-[var(--tadbir-text-primary)]">
                پیکربندی ماژول‌ها در فضاهای کاری
              </h2>
            </div>
            <p className="text-[12.5px] text-[var(--tadbir-text-muted)] leading-relaxed">
              مجاز بودن ماژول‌ها توسط اشتراک سازمان تعیین می‌شود، اما فعال‌سازی عملیاتی هر ماژول در سطح هر فضای کاری به‌صورت مستقل انجام می‌گیرد.
            </p>
            <div className="space-y-2">
              {orgWorkspaces.map((ws) => (
                <OceanPanel key={ws.id} className="flex items-center justify-between gap-2 py-2.5 px-3">
                  <span className="text-[12.5px] font-medium text-[var(--tadbir-text-primary)]">
                    {ws.name}
                  </span>
                  <span className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                    {toPersianDigits(ws.activatedModuleKeys.length)} از{' '}
                    {toPersianDigits(ws.entitledModuleKeys.length)} ماژول فعال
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
                <CreditCard className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                <h2 className="text-[14.5px] font-bold text-[var(--tadbir-text-primary)]">
                  اشتراک و امور مالی سازمان
                </h2>
              </div>
              <p className="text-[12.5px] text-[var(--tadbir-text-muted)]">
                طرح فعلی:{' '}
                <strong className="text-[var(--tadbir-text-primary)]">
                  {org.subscriptionPlanName}
                </strong>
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
