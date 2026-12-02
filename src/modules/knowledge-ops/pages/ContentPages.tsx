import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  FileImage,
  FilePlus2,
  GitBranch,
  Send,
  ShieldCheck,
  Sparkles,
  XCircle,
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
import { StructuredBlockEditor } from '../components/StructuredBlockEditor';
import { KO_DEMO_VIEWERS, useKnowledgeOps } from '../useKnowledgeOps';
import {
  CONTENT_CHANNEL_TYPE_LABELS,
  CONTENT_EDITORIAL_STATUS_LABELS,
  CONTENT_PUBLICATION_STATUS_LABELS,
  type ContentChannelType,
  type ContentPublicationMode,
  type StructuredDocument,
} from '../types';

export const ContentDashboardPage: React.FC = () => {
  const ko = useKnowledgeOps();
  const [selectedItemId, setSelectedItemId] = useState<string>(ko.contentItems[0]?.id ?? '');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [assetToLink, setAssetToLink] = useState(ko.assets[0]?.id ?? '');
  const [draftDoc, setDraftDoc] = useState<StructuredDocument | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [editorialFilter, setEditorialFilter] = useState<string>('all');

  const filteredContentItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return ko.contentItems.filter((item) => {
      if (editorialFilter !== 'all' && item.editorialStatus !== editorialFilter) return false;
      if (!q) return true;
      return `${item.title} ${item.contentCode}`.toLowerCase().includes(q);
    });
  }, [ko.contentItems, searchTerm, editorialFilter]);

  const activeItem = useMemo(
    () => ko.contentItems.find((c) => c.id === selectedItemId) ?? ko.contentItems[0] ?? null,
    [ko.contentItems, selectedItemId]
  );

  const activeRevs = useMemo(
    () =>
      activeItem
        ? ko.contentRevisions
            .filter((r) => r.contentItemId === activeItem.id)
            .sort((a, b) => b.versionNumber - a.versionNumber)
        : [],
    [activeItem, ko.contentRevisions]
  );

  const currentRev = useMemo(
    () => activeRevs.find((r) => r.id === activeItem?.currentRevisionId) ?? activeRevs[0] ?? null,
    [activeItem, activeRevs]
  );

  const effectiveDoc: StructuredDocument =
    editingItemId === activeItem?.id && draftDoc
      ? draftDoc
      : currentRev?.bodySnapshot ?? { format: 'tadbir_blocks_v1', blocks: [] };

  const gate = useMemo(
    () => (activeItem ? ko.getContentQualityGate(activeItem.id) : null),
    [activeItem, ko]
  );

  const isCurrentApproved = useMemo(
    () => (activeItem && currentRev ? ko.checkRevisionApproved(activeItem.id, currentRev.id) : false),
    [activeItem, currentRev, ko]
  );

  return (
    <PageSurface>
      <KnowledgeModuleHeader
        domain="content"
        title="عملیات محتوا و تحریریه"
        subtitle="چرخه کامل تولید محتوا از ایده و بریف تا نسخه‌بندی تحریریه، کنترل حقوق دارایی‌های دیجیتال و برنامه‌ریزی انتشار"
        actions={
          <Button variant="primary" size="sm" onClick={() => setShowCreate((v) => !v)}>
            <FilePlus2 className="w-4 h-4 ml-1" />
            آیتم محتوایی جدید
          </Button>
        }
      />

      {feedback && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 px-4 py-2.5 text-xs text-blue-900 dark:text-blue-200 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="font-bold mr-3">بستن</button>
        </div>
      )}

      {showCreate && (
        <OceanPanel title="ایجاد آیتم محتوایی جدید">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <OceanField label="عنوان محتوا" required>
              <OceanInput value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="مثلاً: گزارش سالانه نوآوری محصول" />
            </OceanField>
            <OceanField label="خلاصه تحریریه">
              <OceanInput value={newSummary} onChange={(e) => setNewSummary(e.target.value)} placeholder="خلاصه کوتاه محتوا..." />
            </OceanField>
          </div>
          <div className="flex justify-end gap-2 mt-3">
            <Button size="sm" variant="secondary" onClick={() => setShowCreate(false)}>انصراف</Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                const res = ko.createContentItemDirect({
                  title: newTitle,
                  summary: newSummary,
                  contentTypeId: ko.contentTypes[0]?.id ?? 'ctype-article',
                  categoryId: ko.contentCategories[0]?.id ?? null,
                  priority: 'high',
                });
                setFeedback(res.message);
                if (res.ok && res.id) {
                  setSelectedItemId(res.id);
                  setNewTitle('');
                  setNewSummary('');
                  setShowCreate(false);
                }
              }}
            >
              ایجاد آیتم
            </Button>
          </div>
        </OceanPanel>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <OceanPanel>
          <div className="text-xs text-slate-500">آیتم‌های محتوایی</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {toPersianDigits(ko.contentReport.itemsTotal)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-slate-500">ایده‌های محتوایی</div>
          <div className="text-2xl font-bold text-blue-700 dark:text-blue-400 mt-1 tabular-nums">
            {toPersianDigits(ko.contentIdeas.length)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-slate-500">انتشارهای شبیه‌سازی‌شده</div>
          <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
            {toPersianDigits(ko.contentReport.publishedSimulatedCount)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-slate-500">کانال‌های فعال</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {toPersianDigits(ko.contentChannels.length)}
          </div>
        </OceanPanel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-4">
          <OceanPanel title="فهرست محتواهای فضای کاری">
            <div className="space-y-2.5">
              <OceanFilterBar
                searchValue={searchTerm}
                onSearchChange={setSearchTerm}
                searchPlaceholder="جستجو در عنوان یا کد محتوا..."
                activeFilterCount={editorialFilter !== 'all' ? 1 : 0}
                onResetFilters={() => setEditorialFilter('all')}
                filterColumns={2}
              >
                <OceanField label="وضعیت تحریریه">
                  <CustomSelect
                    value={editorialFilter}
                    onChange={setEditorialFilter}
                    options={[
                      { value: 'all', label: 'همه وضعیت‌ها' },
                      ...Object.entries(CONTENT_EDITORIAL_STATUS_LABELS).map(([value, label]) => ({
                        value,
                        label,
                      })),
                    ]}
                  />
                </OceanField>
              </OceanFilterBar>
              <div className="space-y-2 max-h-[540px] overflow-y-auto">
                {filteredContentItems.length === 0 ? (
                  <div className="text-xs text-slate-500 py-6 text-center">
                    آیتم محتوایی مطابق با این فیلتر یافت نشد.
                  </div>
                ) : (
                  filteredContentItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedItemId(item.id);
                    setEditingItemId(null);
                  }}
                  className={`w-full text-right p-3 rounded-xl border transition-colors ${
                    activeItem?.id === item.id
                      ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700'
                      : 'bg-[var(--tadbir-glass-surface)] border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-slate-500">{item.contentCode}</span>
                    <OceanStatusBadge
                      tone={item.editorialStatus === 'approved' ? 'success' : item.editorialStatus === 'in_review' ? 'warning' : 'neutral'}
                      label={CONTENT_EDITORIAL_STATUS_LABELS[item.editorialStatus]}
                    />
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">{item.title}</div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {CONTENT_PUBLICATION_STATUS_LABELS[item.publicationStatus]}
                  </div>
                  </button>
                  ))
                )}
              </div>
            </div>
          </OceanPanel>
        </div>

        <div className="lg:col-span-8 space-y-4">
          {!activeItem ? (
            <OceanPanel>
              <div className="py-12 text-center text-sm text-slate-500">آیتم محتوایی انتخاب نشده است.</div>
            </OceanPanel>
          ) : (
            <OceanPanel
              title={`${activeItem.contentCode} · ${activeItem.title}`}
              subtitle={`نسخه تحریریه v${toPersianDigits(currentRev?.versionNumber ?? 1)} · وضعیت تأیید نسخه فعلی: ${isCurrentApproved ? 'تأییدشده ✓' : 'تأییدنشده'}`}
              actions={
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const res = ko.submitContentForReview(activeItem.id, KO_DEMO_VIEWERS[1].userId, 'ارسال برای تأیید تحریریه');
                      setFeedback(res.message);
                    }}
                  >
                    <Send className="w-3.5 h-3.5 ml-1" />
                    ارسال برای بازبینی
                  </Button>
                  {currentRev && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        const res = ko.recordContentReviewDecision({
                          contentItemId: activeItem.id,
                          contentRevisionId: currentRev.id,
                          reviewType: 'editorial',
                          decision: 'approve',
                          comments: 'تأیید نسخه تحریریه برای انتشار',
                        });
                        setFeedback(res.message);
                      }}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 ml-1" />
                      تأیید نسخه فعلی
                    </Button>
                  )}
                </div>
              }
            >
              <div className="space-y-4">
                {gate && (
                  <div
                    className={`p-3 rounded-xl border text-xs ${
                      gate.passed
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                    }`}
                  >
                    <div className="font-semibold flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      دروازه کیفیت و حقوق انتشار: {gate.passed ? 'آماده انتشار' : `${toPersianDigits(gate.blockingErrors.length)} مانع فعال`}
                    </div>
                    {gate.blockingErrors.map((err, i) => (
                      <div key={i} className="mt-1">• {err}</div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <FileImage className="w-4 h-4 text-blue-600 shrink-0" />
                  <div className="flex-1 min-w-[200px]">
                    <CustomSelect
                      value={assetToLink}
                      onChange={setAssetToLink}
                      options={ko.assets.map((a) => ({ value: a.id, label: `${a.assetCode} · ${a.title}` }))}
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      if (!assetToLink) return;
                      const res = ko.linkDamAssetToContent(activeItem.id, assetToLink, 'featured_image');
                      setFeedback(res.message);
                    }}
                  >
                    اتصال دارایی DAM
                  </Button>
                </div>

                <StructuredBlockEditor
                  document={effectiveDoc}
                  onChange={(next) => {
                    setEditingItemId(activeItem.id);
                    setDraftDoc(next);
                  }}
                  availableNotes={ko.notes}
                  availableAssets={ko.assets}
                />

                <div className="flex justify-end">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      const res = ko.saveNewContentRevision({
                        contentItemId: activeItem.id,
                        title: activeItem.title,
                        summary: activeItem.summary,
                        bodySnapshot: effectiveDoc,
                        changeSummary: 'ویرایش متن تحریریه (نیازمند تأیید مجدد)',
                      });
                      setFeedback(res.message);
                      if (res.ok) setEditingItemId(null);
                    }}
                  >
                    ذخیره نسخه تحریریه جدید
                  </Button>
                </div>
              </div>
            </OceanPanel>
          )}
        </div>
      </div>
    </PageSurface>
  );
};

export const ContentIdeasWorkflowPage: React.FC<{ initialTab?: 'ideas' | 'workflow' }> = () => {
  const ko = useKnowledgeOps();
  const [ideaTitle, setIdeaTitle] = useState('');
  const [ideaDesc, setIdeaDesc] = useState('');
  const [channelType, setChannelType] = useState<ContentChannelType>('blog');
  const [feedback, setFeedback] = useState<string | null>(null);

  return (
    <PageSurface>
      <KnowledgeModuleHeader
        domain="content"
        title="بانک ایده‌ها و جریان تأیید تحریریه"
        subtitle="تبدیل یکتا از ایده به آیتم محتوایی (بدون تکرار) و مدیریت تأییدیه نسخه‌ها"
      />
      {feedback && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 px-4 py-2 text-xs text-blue-900 dark:text-blue-200">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel title="ثبت ایده محتوایی جدید">
          <div className="space-y-3">
            <OceanInput value={ideaTitle} onChange={(e) => setIdeaTitle(e.target.value)} placeholder="عنوان ایده محتوایی..." />
            <OceanInput value={ideaDesc} onChange={(e) => setIdeaDesc(e.target.value)} placeholder="توضیح و هدف ایده..." />
            <CustomSelect
              value={channelType}
              onChange={(v) => setChannelType(v as ContentChannelType)}
              options={Object.entries(CONTENT_CHANNEL_TYPE_LABELS).map(([value, label]) => ({ value, label: String(label) }))}
            />
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                const res = ko.createContentIdea({
                  title: ideaTitle,
                  description: ideaDesc,
                  suggestedContentTypeId: ko.contentTypes[0]?.id ?? 'ctype-article',
                  suggestedChannelType: channelType,
                });
                setFeedback(res.message);
                if (res.ok) {
                  setIdeaTitle('');
                  setIdeaDesc('');
                }
              }}
            >
              <Sparkles className="w-4 h-4 ml-1" />
              ثبت ایده
            </Button>
          </div>
        </OceanPanel>

        <OceanPanel title={`فهرست ایده‌ها (${toPersianDigits(ko.contentIdeas.length)})`}>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {ko.contentIdeas.map((idea) => (
              <div key={idea.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">{idea.ideaCode} · {idea.title}</div>
                  <div className="text-slate-500 mt-0.5">{idea.sourceLabel || 'ثبت مستقیم'}</div>
                </div>
                {idea.convertedContentItemId ? (
                  <OceanStatusBadge tone="success" label="تبدیل‌شده" />
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setFeedback(ko.convertIdeaToContentItem(idea.id).message)}
                  >
                    <GitBranch className="w-3.5 h-3.5 ml-1" />
                    تبدیل به محتوا
                  </Button>
                )}
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};

export const ContentCalendarPublicationsReportsPage: React.FC<{ initialTab?: 'calendar' | 'publications' | 'reports' }> = () => {
  const ko = useKnowledgeOps();
  const [selectedItemId, setSelectedItemId] = useState(ko.contentItems[0]?.id ?? '');
  const [selectedChannelId, setSelectedChannelId] = useState(ko.contentChannels[0]?.id ?? '');
  const [plannedDate, setPlannedDate] = useState('2026-12-05');
  const [pubMode, setPubMode] = useState<ContentPublicationMode>('simulated');
  const [feedback, setFeedback] = useState<string | null>(null);

  return (
    <PageSurface>
      <KnowledgeModuleHeader
        domain="content"
        title="تقویم انتشار، انتشارهای شبیه‌سازی‌شده و گزارش‌ها"
        subtitle="برنامه‌ریزی انتشار روی کانال‌ها با شفافیت کامل بین انتشار شبیه‌سازی‌شده محلی و ثبت خارجی"
      />

      <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>شفافیت انتشار:</strong> این محیط به API شبکه‌های اجتماعی یا CMS خارجی متصل نیست؛ عملیات انتشار به‌صورت{' '}
          <strong>«انتشار شبیه‌سازی‌شده محلی»</strong> یا <strong>«گزارش انتشار دستی خارجی»</strong> ثبت می‌شود.
        </span>
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 px-4 py-2 text-xs text-blue-900 dark:text-blue-200">
          {feedback}
        </div>
      )}

      <OceanPanel title="برنامه‌ریزی یا اجرای انتشار محتوا">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <OceanField label="آیتم محتوا">
            <CustomSelect
              value={selectedItemId}
              onChange={setSelectedItemId}
              options={ko.contentItems.map((c) => ({ value: c.id, label: `${c.contentCode} · ${c.title}` }))}
            />
          </OceanField>
          <OceanField label="کانال هدف">
            <CustomSelect
              value={selectedChannelId}
              onChange={setSelectedChannelId}
              options={ko.contentChannels.map((ch) => ({ value: ch.id, label: ch.name }))}
            />
          </OceanField>
          <OceanField label="تاریخ برنامه‌ریزی">
            <OceanInput type="date" value={plannedDate} onChange={(e) => setPlannedDate(e.target.value)} />
          </OceanField>
          <OceanField label="حالت انتشار">
            <CustomSelect
              value={pubMode}
              onChange={(v) => setPubMode(v as ContentPublicationMode)}
              options={[
                { value: 'simulated', label: 'انتشار شبیه‌سازی‌شده محلی' },
                { value: 'manual_external_confirmed', label: 'ثبت دستی انتشار خارجی' },
              ]}
            />
          </OceanField>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              const res = ko.createPublicationPlan({
                contentItemId: selectedItemId,
                targetChannelId: selectedChannelId,
                plannedAt: plannedDate,
                notes: 'برنامه‌ریزی از تقویم تحریریه',
              });
              setFeedback(res.message);
            }}
          >
            <CalendarDays className="w-3.5 h-3.5 ml-1" />
            ثبت در تقویم انتشار
          </Button>
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              const res = ko.executeContentPublication({
                contentItemId: selectedItemId,
                channelId: selectedChannelId,
                publicationMode: pubMode,
                externalReference: '',
                evidenceNote: 'اجرای ثبت‌شده پس از عبور از دروازه کیفیت و حقوق DAM',
              });
              setFeedback(res.message);
            }}
          >
            <Send className="w-3.5 h-3.5 ml-1" />
            اجرای انتشار مجاز
          </Button>
        </div>
      </OceanPanel>

      <OceanPanel title={`سوابق انتشار (${toPersianDigits(ko.contentPublications.length)})`}>
        <div className="space-y-2">
          {ko.contentPublications.map((pub) => {
            const item = ko.contentItems.find((c) => c.id === pub.contentItemId);
            const ch = ko.contentChannels.find((c) => c.id === pub.channelId);
            return (
              <div key={pub.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {item?.title ?? pub.contentItemId} · کانال: {ch?.name ?? pub.channelId}
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    حالت: {pub.publicationMode === 'simulated' ? 'شبیه‌سازی محلی' : 'ثبت دستی خارجی'} · وضعیت: {pub.status}
                  </div>
                </div>
                {pub.status !== 'withdrawn' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setFeedback(ko.withdrawContentPublication(pub.id, 'برداشت از انتشار توسط تحریریه').message)}
                  >
                    <XCircle className="w-3.5 h-3.5 ml-1" />
                    برداشت از انتشار
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </OceanPanel>
    </PageSurface>
  );
};
