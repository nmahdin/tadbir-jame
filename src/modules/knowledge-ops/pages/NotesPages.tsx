import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Archive,
  BookOpen,
  CheckCircle2,
  Download,
  FilePlus2,
  FolderPlus,
  History,
  Link2,
  Lock,
  MessageSquare,
  Network,
  Pin,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Tag,
  Upload,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import {
  OceanField,
  OceanInput,
  OceanPanel,
  OceanStatusBadge,
  OceanTextarea,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanFilterBar } from '../../../shared/ocean-ui/OceanFilterBar';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { KnowledgeModuleHeader } from '../components/KnowledgeNavHeaders';
import { StructuredBlockEditor } from '../components/StructuredBlockEditor';
import { KO_DEMO_VIEWERS, useKnowledgeOps } from '../useKnowledgeOps';
import {
  NOTE_STATUS_LABELS,
  NOTE_TYPE_LABELS,
  NOTE_VISIBILITY_LABELS,
  type NoteStatus,
  type NoteType,
  type NoteVisibility,
  type StructuredDocument,
} from '../types';

export const NotesWorkspacePage: React.FC = () => {
  const navigate = useNavigate();
  const ko = useKnowledgeOps();
  const [selectedNoteId, setSelectedNoteId] = useState<string>(ko.notes[0]?.id ?? '');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [notebookFilter, setNotebookFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Note form
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<NoteType>('reusable_knowledge');
  const [newVis, setNewVis] = useState<NoteVisibility>('workspace');
  const [newNotebookId, setNewNotebookId] = useState<string>('');
  const [newTemplateId, setNewTemplateId] = useState<string>('');

  // Editor state
  const activeNote = useMemo(
    () => ko.notes.find((n) => n.id === selectedNoteId) ?? ko.notes[0] ?? null,
    [ko.notes, selectedNoteId]
  );
  const activeRevisions = useMemo(
    () =>
      activeNote
        ? ko.noteRevisions
            .filter((r) => r.noteId === activeNote.id)
            .sort((a, b) => b.versionNumber - a.versionNumber)
        : [],
    [activeNote, ko.noteRevisions]
  );
  const currentRev = useMemo(
    () => activeRevisions.find((r) => r.id === activeNote?.currentRevisionId) ?? activeRevisions[0] ?? null,
    [activeNote, activeRevisions]
  );

  const [draftTitle, setDraftTitle] = useState('');
  const [draftDoc, setDraftDoc] = useState<StructuredDocument | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [changeSummary, setChangeSummary] = useState('');
  const [commentText, setCommentText] = useState('');
  const [reviewerId, setReviewerId] = useState(KO_DEMO_VIEWERS[1].userId);

  const effectiveTitle = editingNoteId === activeNote?.id ? draftTitle : (activeNote?.title ?? '');
  const effectiveDoc: StructuredDocument =
    editingNoteId === activeNote?.id && draftDoc
      ? draftDoc
      : currentRev?.contentSnapshot ?? { format: 'tadbir_blocks_v1', blocks: [] };

  const filteredNotes = useMemo(() => {
    return ko.notes.filter((n) => {
      if (statusFilter !== 'all' && n.status !== statusFilter) return false;
      if (notebookFilter !== 'all' && (n.notebookId ?? 'none') !== notebookFilter) return false;
      if (searchTerm.trim() && !`${n.title} ${n.noteCode}`.toLowerCase().includes(searchTerm.trim().toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [ko.notes, statusFilter, notebookFilter, searchTerm]);

  const activeComments = useMemo(
    () => (activeNote ? ko.noteComments.filter((c) => c.noteId === activeNote.id) : []),
    [activeNote, ko.noteComments]
  );
  const backlinks = useMemo(
    () => (activeNote ? ko.getBacklinksForNote(activeNote.id) : []),
    [activeNote, ko]
  );

  const handleCreateNote = () => {
    const res = ko.createNote({
      title: newTitle,
      noteType: newType,
      visibility: newVis,
      notebookId: newNotebookId || null,
      templateId: newTemplateId || null,
    });
    setFeedback(res.message);
    if (res.ok && res.id) {
      setSelectedNoteId(res.id);
      setEditingNoteId(null);
      setNewTitle('');
      setShowCreate(false);
    }
  };

  const handleSaveRevision = () => {
    if (!activeNote || !currentRev) return;
    const res = ko.saveNoteRevision({
      noteId: activeNote.id,
      baseRevisionId: currentRev.id,
      title: effectiveTitle,
      document: effectiveDoc,
      changeSummary: changeSummary || 'ویرایش ساختاریافته سند',
    });
    setFeedback(res.message);
    if (res.ok) {
      setEditingNoteId(null);
      setChangeSummary('');
    }
  };

  return (
    <PageSurface>
      <KnowledgeModuleHeader
        domain="notes"
        title="میز کار یادداشت‌ها و پایگاه دانش (Notes 2.0)"
        subtitle="ویرایشگر بلوکی ساخت‌یافته، کنترل دسترسی خصوصی/فضای کاری، تاریخچه نسخه‌ها و تبدیل مستقیم به وظیفه یا ایده محتوا"
        actions={
          <Button variant="primary" size="sm" onClick={() => setShowCreate((v) => !v)}>
            <FilePlus2 className="w-4 h-4 ml-1" />
            یادداشت جدید
          </Button>
        }
      />

      {feedback && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 px-4 py-2.5 text-xs text-blue-900 dark:text-blue-200 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="font-bold mr-3">
            بستن
          </button>
        </div>
      )}

      {showCreate && (
        <OceanPanel title="ایجاد یادداشت یا صفحه دانش جدید">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <OceanField label="عنوان یادداشت" required>
              <OceanInput
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="مثلاً: راهنمای استقرار محصول فصل چهارم"
              />
            </OceanField>
            <OceanField label="نوع یادداشت">
              <CustomSelect
                value={newType}
                onChange={(v) => setNewType(v as NoteType)}
                options={Object.entries(NOTE_TYPE_LABELS).map(([value, label]) => ({ value, label }))}
              />
            </OceanField>
            <OceanField label="حریم خصوصی و دسترسی">
              <CustomSelect
                value={newVis}
                onChange={(v) => setNewVis(v as NoteVisibility)}
                options={Object.entries(NOTE_VISIBILITY_LABELS).map(([value, label]) => ({ value, label }))}
              />
            </OceanField>
            <OceanField label="دفترچه / قالب">
              <CustomSelect
                value={newNotebookId}
                onChange={setNewNotebookId}
                options={[
                  { value: '', label: 'بدون دفترچه' },
                  ...ko.notebooks.map((nb) => ({ value: nb.id, label: nb.name })),
                ]}
              />
            </OceanField>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="w-64">
              <CustomSelect
                value={newTemplateId}
                onChange={setNewTemplateId}
                options={[
                  { value: '', label: 'بدون قالب (سند خالی)' },
                  ...ko.noteTemplates.map((t) => ({ value: t.id, label: `قالب: ${t.name}` })),
                ]}
              />
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => setShowCreate(false)}>
                انصراف
              </Button>
              <Button variant="primary" size="sm" onClick={handleCreateNote}>
                ایجاد یادداشت
              </Button>
            </div>
          </div>
        </OceanPanel>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <OceanPanel>
          <div className="text-xs text-slate-500">یادداشت‌های مجاز قابل مشاهده</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {toPersianDigits(ko.notesReport.totalNotes)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-slate-500">یادداشت‌های خصوصی شما</div>
          <div className="text-2xl font-bold text-blue-700 dark:text-blue-400 mt-1 tabular-nums">
            {toPersianDigits(ko.notesReport.privateNotesCount)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-slate-500">نسخه‌های ثبت‌شده</div>
          <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
            {toPersianDigits(ko.noteRevisions.length)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-slate-500">یادداشت‌های بدون پیوند</div>
          <div className="text-2xl font-bold text-amber-700 dark:text-amber-400 mt-1 tabular-nums">
            {toPersianDigits(ko.orphanNotes.length)}
          </div>
        </OceanPanel>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Note List */}
        <div className="lg:col-span-4 space-y-3">
          <OceanPanel title="فهرست یادداشت‌ها">
            <div className="space-y-2.5">
              <OceanFilterBar
                searchValue={searchTerm}
                onSearchChange={setSearchTerm}
                searchPlaceholder="جستجو در عنوان یا کد یادداشت..."
                activeFilterCount={(statusFilter !== 'all' ? 1 : 0) + (notebookFilter !== 'all' ? 1 : 0)}
                onResetFilters={() => {
                  setStatusFilter('all');
                  setNotebookFilter('all');
                }}
                filterColumns={2}
              >
                <OceanField label="وضعیت یادداشت">
                  <CustomSelect
                    value={statusFilter}
                    onChange={setStatusFilter}
                    options={[
                      { value: 'all', label: 'همه وضعیت‌ها' },
                      ...Object.entries(NOTE_STATUS_LABELS).map(([value, label]) => ({ value, label })),
                    ]}
                  />
                </OceanField>
                <OceanField label="دفترچه">
                  <CustomSelect
                    value={notebookFilter}
                    onChange={setNotebookFilter}
                    options={[
                      { value: 'all', label: 'همه دفترچه‌ها' },
                      { value: 'none', label: 'بدون دفترچه' },
                      ...ko.notebooks.map((nb) => ({ value: nb.id, label: nb.name })),
                    ]}
                  />
                </OceanField>
              </OceanFilterBar>

              <div className="space-y-2 max-h-[540px] overflow-y-auto pt-1">
                {filteredNotes.length === 0 ? (
                  <div className="text-xs text-slate-500 py-6 text-center">
                    یادداشتی با این فیلتر یافت نشد.
                  </div>
                ) : (
                  filteredNotes.map((note) => {
                    const isSelected = activeNote?.id === note.id;
                    return (
                      <button
                        key={note.id}
                        type="button"
                        onClick={() => {
                          setSelectedNoteId(note.id);
                          setEditingNoteId(null);
                        }}
                        className={`w-full text-right p-3 rounded-xl border transition-colors ${
                          isSelected
                            ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700'
                            : 'bg-[var(--tadbir-glass-surface)] border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono text-slate-500">{note.noteCode}</span>
                          <div className="flex items-center gap-1">
                            {note.visibility === 'private' && <Lock className="w-3.5 h-3.5 text-amber-600" />}
                            {note.isPinned && <Pin className="w-3.5 h-3.5 text-blue-600" />}
                            <OceanStatusBadge
                              tone={
                                note.status === 'approved_internal'
                                  ? 'success'
                                  : note.status === 'in_review'
                                    ? 'warning'
                                    : 'neutral'
                              }
                              label={NOTE_STATUS_LABELS[note.status]}
                            />
                          </div>
                        </div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1 line-clamp-1">
                          {note.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
                          <span>{NOTE_TYPE_LABELS[note.noteType]}</span>
                          <span>{NOTE_VISIBILITY_LABELS[note.visibility]}</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </OceanPanel>
        </div>

        {/* Active Note Editor & Governance */}
        <div className="lg:col-span-8 space-y-4">
          {!activeNote ? (
            <OceanPanel>
              <div className="py-12 text-center text-sm text-slate-500">
                یک یادداشت انتخاب کنید یا یادداشت جدید بسازید.
              </div>
            </OceanPanel>
          ) : (
            <>
              <OceanPanel
                title={`${activeNote.noteCode} · ${activeNote.title}`}
                subtitle={`مالک: ${activeNote.ownerName} · دسترسی: ${NOTE_VISIBILITY_LABELS[activeNote.visibility]} · نسخه فعلی: v${toPersianDigits(currentRev?.versionNumber ?? 1)}`}
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const res = ko.convertNoteToContentIdea(activeNote.id);
                        setFeedback(res.message);
                      }}
                    >
                      <Sparkles className="w-3.5 h-3.5 ml-1" />
                      تبدیل به ایده محتوا
                    </Button>
                    <Button size="sm" variant="primary" onClick={handleSaveRevision}>
                      <Save className="w-3.5 h-3.5 ml-1" />
                      ذخیره نسخه جدید
                    </Button>
                  </div>
                }
              >
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <OceanField label="عنوان سند">
                      <OceanInput
                        value={effectiveTitle}
                        onChange={(e) => {
                          if (editingNoteId !== activeNote.id) {
                            setEditingNoteId(activeNote.id);
                            setDraftDoc(effectiveDoc);
                          }
                          setDraftTitle(e.target.value);
                        }}
                      />
                    </OceanField>
                    <OceanField label="سطح دسترسی">
                      <CustomSelect
                        value={activeNote.visibility}
                        onChange={(v) => {
                          const res = ko.updateNoteMeta(activeNote.id, { visibility: v as NoteVisibility });
                          setFeedback(res.message);
                        }}
                        options={Object.entries(NOTE_VISIBILITY_LABELS).map(([value, label]) => ({
                          value,
                          label,
                        }))}
                      />
                    </OceanField>
                    <OceanField label="وضعیت چرخه عمر">
                      <CustomSelect
                        value={activeNote.status}
                        onChange={(v) => {
                          const res = ko.updateNoteMeta(activeNote.id, { status: v as NoteStatus });
                          setFeedback(res.message);
                        }}
                        options={Object.entries(NOTE_STATUS_LABELS).map(([value, label]) => ({
                          value,
                          label,
                        }))}
                      />
                    </OceanField>
                  </div>

                  <OceanInput
                    value={changeSummary}
                    onChange={(e) => setChangeSummary(e.target.value)}
                    placeholder="خلاصه تغییرات این نسخه (اختیاری)..."
                  />

                  <StructuredBlockEditor
                    document={effectiveDoc}
                    onChange={(next) => {
                      if (editingNoteId !== activeNote.id) {
                        setEditingNoteId(activeNote.id);
                        setDraftTitle(activeNote.title);
                      }
                      setDraftDoc(next);
                    }}
                    availableNotes={ko.notes}
                    availableAssets={ko.assets}
                    onOpenNote={(id) => {
                      setSelectedNoteId(id);
                      setEditingNoteId(null);
                    }}
                    onOpenAsset={() => navigate('/dam')}
                    onConvertChecklistItemToTask={(blockId, itemId) => {
                      const res = ko.convertNoteChecklistItemToTask(activeNote.id, blockId, itemId);
                      setFeedback(res.message);
                    }}
                  />
                </div>
              </OceanPanel>

              {/* Bottom Governance Row: Revisions + Review + Comments + Backlinks */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <OceanPanel title="تاریخچه نسخه‌ها (بازیابی غیرمخرب)">
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {activeRevisions.map((rev) => (
                      <div
                        key={rev.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            نسخه v{toPersianDigits(rev.versionNumber)} · {rev.createdByName}
                          </div>
                          <div className="text-slate-500 mt-0.5">{rev.changeSummary}</div>
                        </div>
                        {rev.id === activeNote.currentRevisionId ? (
                          <OceanStatusBadge tone="success" label="فعلی" />
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              const res = ko.restoreNoteRevision(activeNote.id, rev.id);
                              setFeedback(res.message);
                            }}
                          >
                            <RotateCcw className="w-3.5 h-3.5 ml-1" />
                            بازیابی
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </OceanPanel>

                <OceanPanel title="بازبینی داخلی، پیوندهای برگشتی و دیدگاه‌ها">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <CustomSelect
                          value={reviewerId}
                          onChange={setReviewerId}
                          options={KO_DEMO_VIEWERS.map((v) => ({ value: v.userId, label: v.name }))}
                        />
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          const res = ko.submitNoteForReview(activeNote.id, reviewerId, 'درخواست بازبینی داخلی');
                          setFeedback(res.message);
                        }}
                      >
                        <Send className="w-3.5 h-3.5 ml-1" />
                        ارسال برای بازبینی
                      </Button>
                    </div>

                    <div className="text-xs text-slate-500">
                      پیوندهای برگشتی (Backlinks): <strong>{toPersianDigits(backlinks.length)}</strong> مورد
                    </div>

                    <div className="space-y-1.5 max-h-28 overflow-y-auto">
                      {activeComments.map((c) => (
                        <div key={c.id} className="text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                          <span className="font-semibold text-slate-900 dark:text-white">{c.authorName}: </span>
                          <span className="text-slate-600 dark:text-slate-300">{c.content}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <OceanInput
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="ثبت دیدگاه روی یادداشت..."
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          if (!commentText.trim()) return;
                          const res = ko.addNoteComment(activeNote.id, commentText);
                          setFeedback(res.message);
                          if (res.ok) setCommentText('');
                        }}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </OceanPanel>
              </div>
            </>
          )}
        </div>
      </div>
    </PageSurface>
  );
};

export const NotesNotebooksDiscoveryPage: React.FC<{ initialTab?: 'notebooks' | 'discovery' }> = () => {
  const ko = useKnowledgeOps();
  const [nbName, setNbName] = useState('');
  const [nbDesc, setNbDesc] = useState('');
  const [tagName, setTagName] = useState('');
  const [colName, setColName] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  return (
    <PageSurface>
      <KnowledgeModuleHeader
        domain="notes"
        title="دفترچه‌ها، برچسب‌ها و شبکه پیوند دانش"
        subtitle="ساختاردهی درختی دفترچه‌ها بدون چرخه، مجموعه‌ها و کشف یادداشت‌های بدون پیوند"
      />

      {feedback && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 px-4 py-2 text-xs text-blue-900 dark:text-blue-200">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel title="دفترچه‌های یادداشت (Notebooks)">
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <OceanInput value={nbName} onChange={(e) => setNbName(e.target.value)} placeholder="نام دفترچه جدید..." />
              <OceanInput value={nbDesc} onChange={(e) => setNbDesc(e.target.value)} placeholder="توضیح کوتاه..." />
            </div>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                const res = ko.createNotebook({
                  name: nbName,
                  description: nbDesc,
                  parentNotebookId: null,
                  visibility: 'workspace',
                });
                setFeedback(res.message);
                if (res.ok) {
                  setNbName('');
                  setNbDesc('');
                }
              }}
            >
              <FolderPlus className="w-4 h-4 ml-1" />
              ایجاد دفترچه
            </Button>

            <div className="space-y-2 pt-2">
              {ko.notebooks.map((nb) => (
                <div
                  key={nb.id}
                  className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{nb.name}</div>
                    <div className="text-slate-500 mt-0.5">{nb.description || '—'}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <OceanStatusBadge
                      tone={nb.status === 'active' ? 'success' : 'neutral'}
                      label={nb.status === 'active' ? 'فعال' : 'بایگانی'}
                    />
                    {nb.status === 'active' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          const res = ko.archiveNotebook(nb.id, 'keep_visible_flagged');
                          setFeedback(res.message);
                        }}
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </OceanPanel>

        <OceanPanel title="برچسب‌ها، مجموعه‌ها و کشف یادداشت‌های ایزوله">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <OceanInput value={tagName} onChange={(e) => setTagName(e.target.value)} placeholder="نام برچسب جدید..." />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  const res = ko.createNoteTag(tagName);
                  setFeedback(res.message);
                  if (res.ok) setTagName('');
                }}
              >
                <Tag className="w-3.5 h-3.5 ml-1" />
                افزودن برچسب
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ko.noteTags.map((t) => (
                <span
                  key={t.id}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200"
                >
                  #{t.name}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <OceanInput value={colName} onChange={(e) => setColName(e.target.value)} placeholder="نام مجموعه جدید..." />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  const res = ko.createNoteCollection(colName, '');
                  setFeedback(res.message);
                  if (res.ok) setColName('');
                }}
              >
                افزودن مجموعه
              </Button>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-900 dark:text-white mb-2 flex items-center gap-1.5">
                <Network className="w-4 h-4 text-blue-600" />
                یادداشت‌های ایزوله (بدون پیوند داخلی): {toPersianDigits(ko.orphanNotes.length)} مورد
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {ko.orphanNotes.map((n) => (
                  <div key={n.id} className="text-xs px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 flex justify-between">
                    <span>{n.title}</span>
                    <span className="font-mono text-slate-500">{n.noteCode}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};

export const NotesTemplatesReportsPage: React.FC<{ initialTab?: 'templates' | 'reports' }> = () => {
  const ko = useKnowledgeOps();
  const [importJsonText, setImportJsonText] = useState('');
  const [exportPreview, setExportPreview] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  return (
    <PageSurface>
      <KnowledgeModuleHeader
        domain="notes"
        title="قالب‌ها، صف بازبینی دانش و گزارش‌ها"
        subtitle="مدیریت قالب‌های استاندارد، تصمیم‌گیری بازبینی یادداشت‌ها و خروجی/ورودی مجاز JSON"
      />

      {feedback && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 px-4 py-2 text-xs text-blue-900 dark:text-blue-200">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel title="صف بازبینی دانش (تأیید داخلی)">
          <div className="space-y-2.5">
            {ko.noteReviews.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">درخواست بازبینی فعالی ثبت نشده است.</div>
            ) : (
              ko.noteReviews.map((rev) => {
                const note = ko.notes.find((n) => n.id === rev.noteId);
                return (
                  <div key={rev.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {note?.title ?? rev.noteId}
                      </span>
                      <OceanStatusBadge
                        tone={rev.decision === 'approved' ? 'success' : rev.decision === 'pending' ? 'warning' : 'danger'}
                        label={rev.decision === 'approved' ? 'تأییدشده' : rev.decision === 'pending' ? 'در انتظار' : 'نیاز به اصلاح'}
                      />
                    </div>
                    <div className="text-slate-500">بازبین: {rev.reviewerName} · {rev.comments || '—'}</div>
                    {rev.decision === 'pending' && (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            const res = ko.decideNoteReview(rev.id, 'approved', 'تأیید داخلی انجام شد');
                            setFeedback(res.message);
                          }}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 ml-1" />
                          تأیید دانش
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            const res = ko.decideNoteReview(rev.id, 'changes_requested', 'نیاز به تکمیل مستند');
                            setFeedback(res.message);
                          }}
                        >
                          درخواست اصلاح
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </OceanPanel>

        <OceanPanel title="خروجی و ورودی JSON مجاز یادداشت‌ها">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  const out = ko.exportAuthorizedNotesJson(false);
                  setExportPreview(out);
                  setFeedback('خروجی JSON یادداشت‌های فضای کاری (بدون یادداشت‌های خصوصی) آماده شد.');
                }}
              >
                <Download className="w-3.5 h-3.5 ml-1" />
                خروجی مجاز فضای کاری
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  const out = ko.exportAuthorizedNotesJson(true);
                  setExportPreview(out);
                  setFeedback('خروجی شامل یادداشت‌های خصوصی مالک جاری آماده شد.');
                }}
              >
                <History className="w-3.5 h-3.5 ml-1" />
                خروجی شامل یادداشت‌های خصوصی من
              </Button>
            </div>
            {exportPreview && (
              <OceanTextarea rows={5} value={exportPreview} readOnly dir="ltr" className="font-mono text-[11px]" />
            )}
            <OceanTextarea
              rows={4}
              value={importJsonText}
              onChange={(e) => setImportJsonText(e.target.value)}
              placeholder="متن JSON خروجی یادداشت‌ها را برای ورود غیرمخرب اینجا وارد کنید..."
              dir="ltr"
              className="font-mono text-[11px]"
            />
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                const res = ko.importNotesJson(importJsonText);
                setFeedback(res.message);
                if (res.ok) setImportJsonText('');
              }}
            >
              <Upload className="w-3.5 h-3.5 ml-1" />
              ورود یادداشت‌ها از JSON
            </Button>
          </div>
        </OceanPanel>
      </div>

      <OceanPanel title={`قالب‌های آماده یادداشت (${toPersianDigits(ko.noteTemplates.length)})`}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {ko.noteTemplates.map((tpl) => (
            <div key={tpl.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-slate-900 dark:text-white">{tpl.name}</span>
                <BookOpen className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-xs text-slate-500">{tpl.description}</p>
              <div className="text-[11px] text-slate-400">
                {toPersianDigits(tpl.defaultDocument.blocks.length)} بلوک ساخت‌یافته · {NOTE_TYPE_LABELS[tpl.noteType]}
              </div>
            </div>
          ))}
        </div>
      </OceanPanel>
    </PageSurface>
  );
};
