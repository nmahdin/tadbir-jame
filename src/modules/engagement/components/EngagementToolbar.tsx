import React, { useState } from 'react';
import { Building2, Download, RotateCcw, ShieldCheck, Upload } from 'lucide-react';
import { useTadbir } from '../../../core/context/TadbirContext';
import { useEngagement } from '../EngagementContext';
import type { DemoActorRole } from '../types';
import { OceanButton, OceanSelect, OceanStatusBadge, OceanTextarea } from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanDialog } from '../../../shared/ocean-ui/OceanOverlays';

const ROLE_OPTIONS: Array<{ value: DemoActorRole; label: string }> = [
  { value: 'organizer', label: 'نقش نمایشی: برگزارکننده / مدیر' },
  { value: 'editor', label: 'نقش نمایشی: ویرایشگر محتوا' },
  { value: 'reviewer', label: 'نقش نمایشی: بازبین و ناظر' },
  { value: 'judge', label: 'نقش نمایشی: داور مسابقه' },
  { value: 'participant', label: 'نقش نمایشی: شرکت‌کننده' },
];

export const EngagementToolbar: React.FC<{
  moduleLabel: string;
}> = ({ moduleLabel }) => {
  const { activeWorkspace, pushToast } = useTadbir();
  const {
    demoRole,
    setDemoRole,
    exportRepositoryJson,
    importRepositoryJson,
    resetDemoRepository,
  } = useEngagement();

  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');

  const handleDownloadBackup = () => {
    const json = exportRepositoryJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tadbir-engagement-${activeWorkspace.slug}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({
      tone: 'success',
      title: 'خروجی JSON مخزن آماده شد',
      description: 'تمام داده‌های محلی ماژول‌ها در فایل JSON ذخیره شد.',
    });
  };

  const handleImport = () => {
    const res = importRepositoryJson(importText);
    if (res.ok) {
      setImportOpen(false);
      setImportText('');
    } else {
      pushToast({ tone: 'danger', title: 'خطا در بازیابی JSON', description: res.message });
    }
  };

  return (
    <>
      <div className="woodsy-card px-4 py-2.5 flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center flex-wrap gap-2 text-[12px] min-w-0">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--tadbir-text-primary)] whitespace-nowrap">
            <Building2 className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)] shrink-0" />
            {activeWorkspace.name}
          </span>
          <OceanStatusBadge tone="neutral" label={`ماژول ${moduleLabel}`} />
        </div>

        <div className="flex items-center flex-wrap gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[var(--tadbir-text-muted)] shrink-0" />
            <OceanSelect
              aria-label="تغییر نقش نمایشی برای بررسی دسترسی‌ها"
              fullWidth={false}
              className="h-8 text-[12px] min-w-[185px]"
              value={demoRole}
              onChange={(e) => setDemoRole(e.target.value as DemoActorRole)}
              options={ROLE_OPTIONS}
            />
          </div>

          <OceanButton
            variant="secondary"
            size="sm"
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={handleDownloadBackup}
          >
            پشتیبان JSON
          </OceanButton>
          <OceanButton
            variant="secondary"
            size="sm"
            icon={<Upload className="w-3.5 h-3.5" />}
            onClick={() => setImportOpen(true)}
          >
            بازیابی
          </OceanButton>
          <OceanButton
            variant="ghost"
            size="sm"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={resetDemoRepository}
          >
            بازنشانی دمو
          </OceanButton>
        </div>
      </div>

      <OceanDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="بازیابی داده‌های مخزن محلی از JSON"
        description="فایل پشتیبان JSON تولیدشده توسط سامانه را در کادر زیر وارد کنید تا تمام روابط و رکوردها بازیابی شود."
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setImportOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleImport} disabled={!importText.trim()}>
              بازیابی داده‌ها
            </OceanButton>
          </>
        }
      >
        <OceanTextarea
          rows={8}
          dir="ltr"
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          placeholder='{"schemaVersion": 1, ...}'
        />
      </OceanDialog>
    </>
  );
};
