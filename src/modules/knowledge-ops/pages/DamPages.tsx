import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileImage,
  FilePlus2,
  FolderPlus,
  Layers,
  Link2,
  Scale,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import {
  OceanField,
  OceanInput,
  OceanPanel,
  OceanStatusBadge,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanFilterBar } from '../../../shared/ocean-ui/OceanFilterBar';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { KnowledgeModuleHeader } from '../components/KnowledgeNavHeaders';
import { KO_DEMO_VIEWERS, useKnowledgeOps } from '../useKnowledgeOps';
import {
  ASSET_AVAILABILITY_LABELS,
  ASSET_LICENSE_LABELS,
  ASSET_STATUS_LABELS,
  ASSET_TYPE_LABELS,
  type AssetLicenseType,
  type DigitalAssetType,
} from '../types';

export const DamLibraryPage: React.FC = () => {
  const ko = useKnowledgeOps();
  const [selectedAssetId, setSelectedAssetId] = useState<string>(ko.assets[0]?.id ?? '');
  const [showRegister, setShowRegister] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // New Asset Form
  const [title, setTitle] = useState('');
  const [fileName, setFileName] = useState('brand-visual-1404.png');
  const [assetType, setAssetType] = useState<DigitalAssetType>('image');
  const [licenseType, setLicenseType] = useState<AssetLicenseType>('internal_owned');
  const [rightsHolder, setRightsHolder] = useState('گروه فناوری آوا پارس');
  const [validUntil, setValidUntil] = useState('2027-06-01');
  const [newVerSummary, setNewVerSummary] = useState('');

  const activeAsset = useMemo(
    () => ko.assets.find((a) => a.id === selectedAssetId) ?? ko.assets[0] ?? null,
    [ko.assets, selectedAssetId]
  );

  const filteredAssets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return ko.assets.filter((a) => {
      if (typeFilter !== 'all' && a.assetType !== typeFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      return !q || `${a.title} ${a.assetCode} ${a.fileExtension ?? ''}`.toLowerCase().includes(q);
    });
  }, [ko.assets, searchTerm, typeFilter, statusFilter]);

  const activeVersions = useMemo(
    () =>
      activeAsset
        ? ko.assetVersions
            .filter((v) => v.assetId === activeAsset.id)
            .sort((a, b) => b.versionNumber - a.versionNumber)
        : [],
    [activeAsset, ko.assetVersions]
  );

  const activeUsage = useMemo(
    () => (activeAsset ? ko.assetUsageRefs.filter((u) => u.assetId === activeAsset.id) : []),
    [activeAsset, ko.assetUsageRefs]
  );

  const activeRightsEval = useMemo(
    () => (activeAsset ? ko.getAssetRightsEval(activeAsset) : null),
    [activeAsset, ko]
  );

  const handleRegisterAsset = () => {
    const res = ko.registerDigitalAsset({
      title,
      description: 'دارایی ثبت‌شده در کتابخانه مدیریت دارایی دیجیتال تدبیر',
      assetType,
      originalFilename: fileName,
      mimeType: assetType === 'image' ? 'image/png' : assetType === 'document' ? 'application/pdf' : 'application/octet-stream',
      fileSizeBytes: 245000,
      creatorAttribution: ko.actorName,
      sourceLabel: 'ثبت داخلی فراداده (localStorage)',
      keywords: ['برند', 'آوا پارس'],
      folderId: ko.assetFolders[0]?.id ?? null,
      categoryId: ko.assetCategories[0]?.id ?? null,
      visibility: 'workspace',
      storageProviderType: 'metadata_registry_only',
      storageReference: null,
      licenseType,
      rightsHolder,
      usageScope: 'all_channels',
      allowedChannelTypes: ['blog', 'website', 'social_platform'],
      validUntil: validUntil || null,
      attributionRequired: false,
      attributionText: '',
    });
    setFeedback(res.message);
    if (res.ok && res.id) {
      setSelectedAssetId(res.id);
      setTitle('');
      setShowRegister(false);
    }
  };

  return (
    <PageSurface>
      <KnowledgeModuleHeader
        domain="dam"
        title="مدیریت دارایی دیجیتال"
        subtitle="فهرست متادیتای دارایی‌ها، نسخه‌بندی، حقوق مصرف و کنترل ایمن حذف بر اساس نقشه مصرف بین‌ماژولی"
        actions={
          <Button variant="primary" size="sm" onClick={() => setShowRegister((v) => !v)}>
            <FilePlus2 className="w-4 h-4 ml-1" />
            ثبت دارایی جدید
          </Button>
        }
      />

      {/* Honest Metadata-Only Storage Disclosure */}
      <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>شفافیت ذخیره‌سازی محلی:</strong> در این نسخه پیش‌نمایش مرورگر، فقط فراداده، نسخه‌ها، حقوق مصرف و ارجاعات دارایی‌ها در{' '}
          <code>localStorage</code> ذخیره می‌شوند و فایل‌های باینری واقعی در سرور ابری آپلود نمی‌گردند.
        </span>
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 px-4 py-2.5 text-xs text-blue-900 dark:text-blue-200 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="font-bold mr-3">
            بستن
          </button>
        </div>
      )}

      {showRegister && (
        <OceanPanel title="ثبت دارایی دیجیتال جدید (فراداده و حقوق مصرف)">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <OceanField label="عنوان دارایی" required>
              <OceanInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً: بنر معرفی کمپین زمستانه" />
            </OceanField>
            <OceanField label="نام فایل مرجع">
              <OceanInput value={fileName} onChange={(e) => setFileName(e.target.value)} dir="ltr" />
            </OceanField>
            <OceanField label="نوع دارایی">
              <CustomSelect
                value={assetType}
                onChange={(v) => setAssetType(v as DigitalAssetType)}
                options={Object.entries(ASSET_TYPE_LABELS).map(([value, label]) => ({ value, label }))}
              />
            </OceanField>
            <OceanField label="نوع مجوز (License)">
              <CustomSelect
                value={licenseType}
                onChange={(v) => setLicenseType(v as AssetLicenseType)}
                options={Object.entries(ASSET_LICENSE_LABELS).map(([value, label]) => ({ value, label }))}
              />
            </OceanField>
            <OceanField label="صاحب امتیاز / مالک حقوق">
              <OceanInput value={rightsHolder} onChange={(e) => setRightsHolder(e.target.value)} />
            </OceanField>
            <OceanField label="تاریخ اعتبار مجوز">
              <OceanInput type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
            </OceanField>
          </div>
          <div className="flex justify-end gap-2 mt-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button size="sm" variant="secondary" onClick={() => setShowRegister(false)}>انصراف</Button>
            <Button size="sm" variant="primary" onClick={handleRegisterAsset}>ثبت دارایی</Button>
          </div>
        </OceanPanel>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <OceanPanel>
          <div className="text-xs text-slate-500">کل دارایی‌های مجاز</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {toPersianDigits(ko.damReport.totalAssets)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-slate-500">دارایی‌های در حال مصرف</div>
          <div className="text-2xl font-bold text-blue-700 dark:text-blue-400 mt-1 tabular-nums">
            {toPersianDigits(ko.assetUsageRefs.length)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-slate-500">مجوزهای منقضی / مسدود</div>
          <div className="text-2xl font-bold text-rose-700 dark:text-rose-400 mt-1 tabular-nums">
            {toPersianDigits(ko.damReport.expiringOrExpiredLicensesCount)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-slate-500">کاندیداهای تکراری</div>
          <div className="text-2xl font-bold text-amber-700 dark:text-amber-400 mt-1 tabular-nums">
            {toPersianDigits(ko.duplicateAssetCandidates.length)}
          </div>
        </OceanPanel>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5">
          <OceanPanel title="کتابخانه دارایی‌ها">
            <div className="space-y-3">
              <OceanFilterBar
                searchValue={searchTerm}
                onSearchChange={setSearchTerm}
                searchPlaceholder="جستجو در نام، کد یا فایل دارایی..."
                activeFilterCount={(typeFilter !== 'all' ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0)}
                onResetFilters={() => {
                  setTypeFilter('all');
                  setStatusFilter('all');
                }}
                filterColumns={2}
              >
                <OceanField label="نوع دارایی">
                  <CustomSelect
                    value={typeFilter}
                    onChange={setTypeFilter}
                    options={[
                      { value: 'all', label: 'همه انواع' },
                      ...Object.entries(ASSET_TYPE_LABELS).map(([value, label]) => ({ value, label })),
                    ]}
                  />
                </OceanField>
                <OceanField label="وضعیت دارایی">
                  <CustomSelect
                    value={statusFilter}
                    onChange={setStatusFilter}
                    options={[
                      { value: 'all', label: 'همه وضعیت‌ها' },
                      ...Object.entries(ASSET_STATUS_LABELS).map(([value, label]) => ({ value, label })),
                    ]}
                  />
                </OceanField>
              </OceanFilterBar>
              <div className="space-y-2 max-h-[520px] overflow-y-auto">
                {filteredAssets.map((asset) => {
                  const ev = ko.getAssetRightsEval(asset);
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => setSelectedAssetId(asset.id)}
                      className={`w-full text-right p-3 rounded-xl border transition-colors ${
                        activeAsset?.id === asset.id
                          ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700'
                          : 'bg-[var(--tadbir-glass-surface)] border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-slate-500">{asset.assetCode}</span>
                        <OceanStatusBadge
                          tone={ev.isPublishable ? 'success' : 'danger'}
                          label={ev.isPublishable ? 'مجاز به مصرف' : 'مسدود حقوقی'}
                        />
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">{asset.title}</div>
                      <div className="text-[11px] text-slate-500 mt-1 flex justify-between">
                        <span>{ASSET_TYPE_LABELS[asset.assetType]} · {ASSET_STATUS_LABELS[asset.status]}</span>
                        <span>{ASSET_AVAILABILITY_LABELS[asset.availabilityStatus]}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </OceanPanel>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {!activeAsset ? (
            <OceanPanel>
              <div className="py-12 text-center text-sm text-slate-500">دارایی انتخاب نشده است.</div>
            </OceanPanel>
          ) : (
            <OceanPanel
              title={`${activeAsset.assetCode} · ${activeAsset.title}`}
              subtitle={`${activeVersions[0]?.originalFilename ?? activeAsset.assetCode} · ${ASSET_AVAILABILITY_LABELS[activeAsset.availabilityStatus]}`}
              actions={
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const res = ko.submitAssetForReview(
                        activeAsset.id,
                        KO_DEMO_VIEWERS[1].userId,
                        'بازبینی کیفیت و حقوق مصرف'
                      );
                      setFeedback(res.message);
                    }}
                  >
                    <Send className="w-3.5 h-3.5 ml-1" />
                    ارسال برای تأیید
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      const res = ko.deleteAssetSafely(activeAsset.id);
                      setFeedback(res.message);
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5 ml-1" />
                    حذف ایمن
                  </Button>
                </div>
              }
            >
              <div className="space-y-4 text-xs">
                {activeRightsEval && (
                  <div
                    className={`p-3 rounded-xl border flex items-start gap-2 ${
                      activeRightsEval.isPublishable
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                    }`}
                  >
                    {activeRightsEval.isPublishable ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-semibold">
                        وضعیت دروازه حقوق مصرف: {activeRightsEval.isPublishable ? 'مجاز' : 'مسدود'}
                      </div>
                      <div className="mt-0.5">{activeRightsEval.messageFa}</div>
                    </div>
                  </div>
                )}

                <div>
                  <div className="font-semibold text-slate-900 dark:text-white mb-2">
                    تاریخچه نسخه‌ها ({toPersianDigits(activeVersions.length)})
                  </div>
                  <div className="space-y-1.5 mb-2">
                    {activeVersions.map((v) => (
                      <div key={v.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 flex justify-between">
                        <span>
                          نسخه v{toPersianDigits(v.versionNumber)} · {v.originalFilename} — {v.changeSummary}
                        </span>
                        <span className="text-slate-500">{v.createdByName}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <OceanInput
                      value={newVerSummary}
                      onChange={(e) => setNewVerSummary(e.target.value)}
                      placeholder="شرح تغییر نسخه جدید دارایی..."
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const res = ko.registerAssetNewVersion({
                          assetId: activeAsset.id,
                          originalFilename: activeVersions[0]?.originalFilename ?? `${activeAsset.assetCode}.dat`,
                          mimeType: activeAsset.mimeType ?? 'application/octet-stream',
                          fileSizeBytes: activeAsset.fileSizeBytes,
                          changeSummary: newVerSummary || 'به‌روزرسانی متادیتای نسخه جدید',
                        });
                        setFeedback(res.message);
                        if (res.ok) setNewVerSummary('');
                      }}
                    >
                      ثبت نسخه جدید
                    </Button>
                  </div>
                </div>

                <div>
                  <div className="font-semibold text-slate-900 dark:text-white mb-2">
                    ارجاعات مصرف فعال ({toPersianDigits(activeUsage.length)}) — جلوگیری از حذف مخرب
                  </div>
                  {activeUsage.length === 0 ? (
                    <div className="text-slate-500">هیچ ارجاع فعالی به این دارایی ثبت نشده است.</div>
                  ) : (
                    <div className="space-y-1.5">
                      {activeUsage.map((u) => (
                        <div key={u.id} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 flex justify-between">
                          <span>
                            {u.sourceModule} · {u.sourceEntityTitle}
                          </span>
                          <span className="text-slate-500">{u.usageType}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </OceanPanel>
          )}
        </div>
      </div>
    </PageSurface>
  );
};

export const DamOrganizeGovernancePage: React.FC<{ initialTab?: 'organize' | 'governance' }> = () => {
  const ko = useKnowledgeOps();
  const [folderName, setFolderName] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  return (
    <PageSurface>
      <KnowledgeModuleHeader
        domain="dam"
        title="سازماندهی، حقوق مصرف و صف بازبینی DAM"
        subtitle="پوشه‌ها، مجموعه‌های هوشمند، مدیریت حقوق/مجوزها و صف تأیید دارایی‌ها"
      />

      {feedback && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 px-4 py-2 text-xs text-blue-900 dark:text-blue-200">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel title="پوشه‌ها و مجموعه‌های هوشمند">
          <div className="space-y-3">
            <div className="flex gap-2">
              <OceanInput value={folderName} onChange={(e) => setFolderName(e.target.value)} placeholder="نام پوشه جدید..." />
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  const res = ko.createAssetFolder(folderName, null, 'workspace');
                  setFeedback(res.message);
                  if (res.ok) setFolderName('');
                }}
              >
                <FolderPlus className="w-4 h-4 ml-1" />
                ایجاد پوشه
              </Button>
            </div>
            <div className="space-y-1.5">
              {ko.assetFolders.map((f) => (
                <div key={f.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-xs flex justify-between">
                  <span className="font-medium text-slate-900 dark:text-white">{f.name}</span>
                  <span className="text-slate-500">{f.visibility}</span>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold mb-2 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-blue-600" />
                مجموعه‌ها ({toPersianDigits(ko.assetCollections.length)})
              </div>
              {ko.assetCollections.map((col) => {
                const matched = col.collectionKind === 'smart' ? ko.evaluateSmartCollection(col).length : 0;
                return (
                  <div key={col.id} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-xs flex justify-between mb-1.5">
                    <span>{col.name}</span>
                    <span className="text-slate-500">
                      {col.collectionKind === 'smart' ? `هوشمند (${toPersianDigits(matched)} دارایی)` : 'دستی'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </OceanPanel>

        <OceanPanel title="صف بازبینی و حقوق مصرف دارایی‌ها">
          <div className="space-y-2.5">
            {ko.assetReviews.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">موردی در صف بازبینی DAM نیست.</div>
            ) : (
              ko.assetReviews.map((rev) => {
                const asset = ko.assets.find((a) => a.id === rev.assetId);
                return (
                  <div key={rev.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-slate-900 dark:text-white">{asset?.title ?? rev.assetId}</span>
                      <OceanStatusBadge
                        tone={rev.decision === 'approved' ? 'success' : rev.decision === 'pending' ? 'warning' : 'danger'}
                        label={rev.decision === 'approved' ? 'تأییدشده' : rev.decision === 'pending' ? 'در انتظار' : 'ردشده'}
                      />
                    </div>
                    {rev.decision === 'pending' && (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => setFeedback(ko.decideAssetReview(rev.id, 'approved', 'تأیید حقوقی و کیفی').message)}
                        >
                          تأیید دارایی
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setFeedback(ko.decideAssetReview(rev.id, 'rejected', 'نیاز به بازنگری مجوز').message)}
                        >
                          رد
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="text-xs font-semibold flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-blue-600" />
                وضعیت حقوق مصرف دارایی‌ها
              </div>
              {ko.assets.map((a) => {
                const ev = ko.getAssetRightsEval(a);
                return (
                  <div key={a.id} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-xs flex justify-between">
                    <span>{a.assetCode} · {a.title}</span>
                    <OceanStatusBadge tone={ev.isPublishable ? 'success' : 'danger'} label={ev.isPublishable ? 'مجاز' : 'مسدود'} />
                  </div>
                );
              })}
            </div>
          </div>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};

export const DamUsageReportsPage: React.FC<{ initialTab?: 'usage' | 'reports' }> = () => {
  const ko = useKnowledgeOps();
  return (
    <PageSurface>
      <KnowledgeModuleHeader
        domain="dam"
        title="نقشه مصرف بین‌ماژولی و گزارش ممیزی DAM"
        subtitle="ردیابی مصرف دارایی‌های دیجیتال در یادداشت‌ها، عملیات محتوا و کمپین‌ها"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel title={`نقشه مصرف دارایی‌ها (${toPersianDigits(ko.assetUsageRefs.length)})`}>
          <div className="space-y-2">
            {ko.assetUsageRefs.map((u) => {
              const asset = ko.assets.find((a) => a.id === u.assetId);
              return (
                <div key={u.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-blue-600 shrink-0" />
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{asset?.title ?? u.assetId}</div>
                      <div className="text-slate-500">{u.sourceModule} ← {u.sourceEntityTitle}</div>
                    </div>
                  </div>
                  <span className="text-slate-500">{u.usageType}</span>
                </div>
              );
            })}
          </div>
        </OceanPanel>

        <OceanPanel title="گزارش ممیزی DAM">
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {ko.assetAuditEvents.slice(0, 20).map((ev) => (
              <div key={ev.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-xs flex justify-between gap-2">
                <div>
                  <div className="font-medium text-slate-900 dark:text-white">{ev.summary}</div>
                  <div className="text-slate-500">{ev.actorName} · {ev.action}</div>
                </div>
                <FileImage className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};
