import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Code2,
  FileImage,
  Heading,
  Link2,
  List,
  ListOrdered,
  MessageSquareQuote,
  Plus,
  Send,
  Table2,
  Trash2,
  Type,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Checkbox } from '../../../components/ui/Checkbox';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { OceanInput, OceanTextarea } from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { computeDocumentChecklistProgress } from '../engine';
import {
  ASSET_AVAILABILITY_LABELS,
  type DigitalAsset,
  type Note,
  type StructuredBlock,
  type StructuredBlockType,
  type StructuredDocument,
} from '../types';

interface StructuredBlockEditorProps {
  document: StructuredDocument;
  onChange?: (next: StructuredDocument) => void;
  readOnly?: boolean;
  availableNotes?: Note[];
  availableAssets?: DigitalAsset[];
  onOpenNote?: (noteId: string) => void;
  onOpenAsset?: (assetId: string) => void;
  onConvertChecklistItemToTask?: (blockId: string, itemId: string) => void;
}

const BLOCK_TYPE_OPTIONS: Array<{ type: StructuredBlockType; label: string; icon: React.ReactNode }> = [
  { type: 'heading', label: 'تیتر', icon: <Heading className="w-3.5 h-3.5" /> },
  { type: 'paragraph', label: 'پاراگراف', icon: <Type className="w-3.5 h-3.5" /> },
  { type: 'checklist', label: 'چک‌لیست', icon: <CheckSquare className="w-3.5 h-3.5" /> },
  { type: 'bullet_list', label: 'فهرست', icon: <List className="w-3.5 h-3.5" /> },
  { type: 'numbered_list', label: 'شماره‌دار', icon: <ListOrdered className="w-3.5 h-3.5" /> },
  { type: 'callout', label: 'کادر نکته', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
  { type: 'quote', label: 'نقل‌قول', icon: <MessageSquareQuote className="w-3.5 h-3.5" /> },
  { type: 'table', label: 'جدول', icon: <Table2 className="w-3.5 h-3.5" /> },
  { type: 'code', label: 'کد', icon: <Code2 className="w-3.5 h-3.5" /> },
  { type: 'internal_link', label: 'پیوند یادداشت', icon: <Link2 className="w-3.5 h-3.5" /> },
  { type: 'asset_ref', label: 'دارایی DAM', icon: <FileImage className="w-3.5 h-3.5" /> },
];

function makeBlockId(prefix = 'blk'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function createEmptyBlock(type: StructuredBlockType): StructuredBlock {
  const id = makeBlockId();
  switch (type) {
    case 'heading':
      return { id, type, level: 2, text: 'عنوان بخش جدید' };
    case 'paragraph':
      return { id, type, text: '' };
    case 'bullet_list':
    case 'numbered_list':
      return { id, type, items: ['مورد اول', 'مورد دوم'] };
    case 'checklist':
      return {
        id,
        type,
        checklistItems: [{ id: makeBlockId('chk'), text: 'گام اجرایی جدید', checked: false, linkedTaskId: null }],
      };
    case 'quote':
      return { id, type, text: '' };
    case 'code':
      return { id, type, language: 'json', text: '{\n  "status": "ok"\n}' };
    case 'callout':
      return { id, type, tone: 'info', text: 'نکته کلیدی برای اعضای تیم...' };
    case 'table':
      return { id, type, headers: ['ستون اول', 'ستون دوم'], rows: [['مقدار ۱', 'مقدار ۲']] };
    case 'internal_link':
      return { id, type, targetNoteId: '', linkLabel: '' };
    case 'asset_ref':
      return { id, type, assetId: '', caption: '' };
  }
}

export const StructuredBlockEditor: React.FC<StructuredBlockEditorProps> = ({
  document,
  onChange,
  readOnly = false,
  availableNotes = [],
  availableAssets = [],
  onOpenNote,
  onOpenAsset,
  onConvertChecklistItemToTask,
}) => {
  const [newChecklistInputs, setNewChecklistInputs] = useState<Record<string, string>>({});

  const checklistProgress = useMemo(() => computeDocumentChecklistProgress(document), [document]);

  const updateBlocks = (nextBlocks: StructuredBlock[]) => {
    if (readOnly || !onChange) return;
    onChange({ format: 'tadbir_blocks_v1', blocks: nextBlocks });
  };

  const updateBlock = (blockId: string, updater: (b: StructuredBlock) => StructuredBlock) => {
    updateBlocks(document.blocks.map((b) => (b.id === blockId ? updater(b) : b)));
  };

  const moveBlock = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= document.blocks.length) return;
    const copy = [...document.blocks];
    const [removed] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, removed);
    updateBlocks(copy);
  };

  const removeBlock = (blockId: string) => {
    updateBlocks(document.blocks.filter((b) => b.id !== blockId));
  };

  const addBlock = (type: StructuredBlockType) => {
    updateBlocks([...document.blocks, createEmptyBlock(type)]);
  };

  return (
    <div className="space-y-3">
      {/* Checklist Progress Bar when document contains checklist items */}
      {checklistProgress.total > 0 && (
        <div className="flex items-center justify-between gap-4 px-3.5 py-2.5 rounded-xl bg-slate-100/70 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 text-xs">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 font-medium">
            <CheckSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>
              پیشرفت چک‌لیست سند: {toPersianDigits(checklistProgress.completed)} از{' '}
              {toPersianDigits(checklistProgress.total)} مورد ({toPersianDigits(checklistProgress.percent ?? 0)}٪)
            </span>
          </div>
          <div className="w-32 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full bg-blue-600 dark:bg-blue-400 transition-all"
              style={{ width: `${checklistProgress.percent ?? 0}%` }}
            />
          </div>
        </div>
      )}

      {/* Blocks */}
      <div className="space-y-3">
        {document.blocks.map((block, idx) => (
          <div
            key={block.id}
            className="group relative rounded-xl border border-slate-200/90 dark:border-slate-800 bg-[var(--tadbir-glass-surface)] p-3.5 transition-colors hover:border-slate-300 dark:hover:border-slate-700"
          >
            {!readOnly && (
              <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-500">
                <span className="font-medium">
                  {BLOCK_TYPE_OPTIONS.find((o) => o.type === block.type)?.label ?? block.type} · بلوک{' '}
                  {toPersianDigits(idx + 1)}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveBlock(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                    title="انتقال به بالا"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveBlock(idx, 1)}
                    disabled={idx === document.blocks.length - 1}
                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                    title="انتقال به پایین"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBlock(block.id)}
                    className="p-1 rounded text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    title="حذف بلوک"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Heading */}
            {block.type === 'heading' &&
              (readOnly ? (
                <div
                  className={
                    block.level === 1
                      ? 'text-lg font-bold text-slate-900 dark:text-white'
                      : block.level === 2
                        ? 'text-base font-bold text-slate-900 dark:text-white'
                        : 'text-sm font-semibold text-slate-800 dark:text-slate-100'
                  }
                >
                  {block.text}
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="w-28 shrink-0">
                    <CustomSelect
                      value={String(block.level ?? 2)}
                      onChange={(v) =>
                        updateBlock(block.id, (b) => ({ ...b, level: Number(v) as 1 | 2 | 3 }))
                      }
                      options={[
                        { value: '1', label: 'تیتر ۱' },
                        { value: '2', label: 'تیتر ۲' },
                        { value: '3', label: 'تیتر ۳' },
                      ]}
                    />
                  </div>
                  <OceanInput
                    value={block.text ?? ''}
                    onChange={(e) => updateBlock(block.id, (b) => ({ ...b, text: e.target.value }))}
                    placeholder="متن تیتر..."
                  />
                </div>
              ))}

            {/* Paragraph */}
            {block.type === 'paragraph' &&
              (readOnly ? (
                <p className="text-sm leading-7 text-slate-700 dark:text-slate-200 whitespace-pre-line">
                  {block.text}
                </p>
              ) : (
                <OceanTextarea
                  rows={3}
                  value={block.text ?? ''}
                  onChange={(e) => updateBlock(block.id, (b) => ({ ...b, text: e.target.value }))}
                  placeholder="متن پاراگراف را اینجا بنویسید (ذخیره‌سازی ساخت‌یافته و ایمن در برابر XSS)..."
                />
              ))}

            {/* Quote */}
            {block.type === 'quote' &&
              (readOnly ? (
                <blockquote className="pr-3.5 border-r-2 border-blue-500 text-sm italic text-slate-600 dark:text-slate-300">
                  {block.text}
                </blockquote>
              ) : (
                <OceanTextarea
                  rows={2}
                  value={block.text ?? ''}
                  onChange={(e) => updateBlock(block.id, (b) => ({ ...b, text: e.target.value }))}
                  placeholder="متن نقل‌قول..."
                />
              ))}

            {/* Callout */}
            {block.type === 'callout' &&
              (readOnly ? (
                <div
                  className={`rounded-lg px-3.5 py-2.5 text-sm border ${
                    block.tone === 'warning'
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                      : block.tone === 'success'
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200'
                  }`}
                >
                  {block.text}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="w-44">
                    <CustomSelect
                      value={block.tone ?? 'info'}
                      onChange={(v) =>
                        updateBlock(block.id, (b) => ({
                          ...b,
                          tone: v as 'info' | 'warning' | 'success',
                        }))
                      }
                      options={[
                        { value: 'info', label: 'اطلاع‌رسانی (آبی)' },
                        { value: 'warning', label: 'هشدار (کهربایی)' },
                        { value: 'success', label: 'تأیید و موفقیت (سبز)' },
                      ]}
                    />
                  </div>
                  <OceanTextarea
                    rows={2}
                    value={block.text ?? ''}
                    onChange={(e) => updateBlock(block.id, (b) => ({ ...b, text: e.target.value }))}
                    placeholder="متن کادر نکته..."
                  />
                </div>
              ))}

            {/* Code */}
            {block.type === 'code' &&
              (readOnly ? (
                <pre
                  dir="ltr"
                  className="rounded-lg bg-slate-950 text-slate-100 p-3 text-xs font-mono overflow-x-auto"
                >
                  <code>{block.text}</code>
                </pre>
              ) : (
                <div className="space-y-2">
                  <OceanInput
                    value={block.language ?? 'text'}
                    onChange={(e) => updateBlock(block.id, (b) => ({ ...b, language: e.target.value }))}
                    placeholder="زبان کد (مثلاً json, ts, sql)"
                    className="max-w-[200px]"
                  />
                  <OceanTextarea
                    dir="ltr"
                    rows={4}
                    value={block.text ?? ''}
                    onChange={(e) => updateBlock(block.id, (b) => ({ ...b, text: e.target.value }))}
                    className="font-mono text-xs"
                  />
                </div>
              ))}

            {/* Bullet / Numbered List */}
            {(block.type === 'bullet_list' || block.type === 'numbered_list') &&
              (readOnly ? (
                block.type === 'bullet_list' ? (
                  <ul className="list-disc pr-5 space-y-1 text-sm text-slate-700 dark:text-slate-200">
                    {(block.items ?? []).map((it, i) => (
                      <li key={i}>{it}</li>
                    ))}
                  </ul>
                ) : (
                  <ol className="list-decimal pr-5 space-y-1 text-sm text-slate-700 dark:text-slate-200">
                    {(block.items ?? []).map((it, i) => (
                      <li key={i}>{it}</li>
                    ))}
                  </ol>
                )
              ) : (
                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-500">هر خط یک مورد از فهرست:</div>
                  <OceanTextarea
                    rows={Math.max(3, (block.items ?? []).length)}
                    value={(block.items ?? []).join('\n')}
                    onChange={(e) =>
                      updateBlock(block.id, (b) => ({
                        ...b,
                        items: e.target.value.split('\n'),
                      }))
                    }
                  />
                </div>
              ))}

            {/* Checklist with Idempotent Convert-to-Task */}
            {block.type === 'checklist' && (
              <div className="space-y-2">
                {(block.checklistItems ?? []).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
                      <Checkbox
                        checked={item.checked}
                        disabled={readOnly}
                        onChange={(checked) =>
                          updateBlock(block.id, (b) => ({
                            ...b,
                            checklistItems: (b.checklistItems ?? []).map((c) =>
                              c.id === item.id
                                ? { ...c, checked, checkedAt: checked ? new Date().toISOString() : null }
                                : c
                            ),
                          }))
                        }
                      />
                      {readOnly ? (
                        <span
                          className={`text-sm ${
                            item.checked
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {item.text}
                        </span>
                      ) : (
                        <input
                          type="text"
                          value={item.text}
                          onChange={(e) =>
                            updateBlock(block.id, (b) => ({
                              ...b,
                              checklistItems: (b.checklistItems ?? []).map((c) =>
                                c.id === item.id ? { ...c, text: e.target.value } : c
                              ),
                            }))
                          }
                          className="w-full bg-transparent text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.linkedTaskId ? (
                        <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          متصل به وظیفه ✓
                        </span>
                      ) : (
                        onConvertChecklistItemToTask && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => onConvertChecklistItemToTask(block.id, item.id)}
                          >
                            <Send className="w-3 h-3 ml-1" />
                            تبدیل به وظیفه
                          </Button>
                        )
                      )}
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, (b) => ({
                              ...b,
                              checklistItems: (b.checklistItems ?? []).filter((c) => c.id !== item.id),
                            }))
                          }
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {!readOnly && (
                  <div className="flex items-center gap-2 pt-1">
                    <OceanInput
                      value={newChecklistInputs[block.id] ?? ''}
                      onChange={(e) =>
                        setNewChecklistInputs((prev) => ({ ...prev, [block.id]: e.target.value }))
                      }
                      placeholder="افزودن مورد جدید چک‌لیست..."
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const txt = (newChecklistInputs[block.id] ?? '').trim();
                          if (!txt) return;
                          updateBlock(block.id, (b) => ({
                            ...b,
                            checklistItems: [
                              ...(b.checklistItems ?? []),
                              { id: makeBlockId('chk'), text: txt, checked: false, linkedTaskId: null },
                            ],
                          }));
                          setNewChecklistInputs((prev) => ({ ...prev, [block.id]: '' }));
                        }
                      }}
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const txt = (newChecklistInputs[block.id] ?? '').trim();
                        if (!txt) return;
                        updateBlock(block.id, (b) => ({
                          ...b,
                          checklistItems: [
                            ...(b.checklistItems ?? []),
                            { id: makeBlockId('chk'), text: txt, checked: false, linkedTaskId: null },
                          ],
                        }));
                        setNewChecklistInputs((prev) => ({ ...prev, [block.id]: '' }));
                      }}
                    >
                      افزودن
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Table */}
            {block.type === 'table' && (
              <div className="space-y-2 overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800">
                      {(block.headers ?? []).map((h, ci) => (
                        <th key={ci} className="border border-slate-200 dark:border-slate-700 p-2 text-right font-semibold">
                          {readOnly ? (
                            h
                          ) : (
                            <input
                              type="text"
                              value={h}
                              onChange={(e) =>
                                updateBlock(block.id, (b) => ({
                                  ...b,
                                  headers: (b.headers ?? []).map((old, i) => (i === ci ? e.target.value : old)),
                                }))
                              }
                              className="w-full bg-transparent focus:outline-none"
                            />
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(block.rows ?? []).map((row, ri) => (
                      <tr key={ri}>
                        {row.map((cell, ci) => (
                          <td key={ci} className="border border-slate-200 dark:border-slate-700 p-2">
                            {readOnly ? (
                              cell
                            ) : (
                              <input
                                type="text"
                                value={cell}
                                onChange={(e) =>
                                  updateBlock(block.id, (b) => ({
                                    ...b,
                                    rows: (b.rows ?? []).map((r, rIdx) =>
                                      rIdx === ri ? r.map((c, cIdx) => (cIdx === ci ? e.target.value : c)) : r
                                    ),
                                  }))
                                }
                                className="w-full bg-transparent focus:outline-none"
                              />
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!readOnly && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      updateBlock(block.id, (b) => ({
                        ...b,
                        rows: [...(b.rows ?? []), (b.headers ?? []).map(() => '')],
                      }))
                    }
                  >
                    <Plus className="w-3.5 h-3.5 ml-1" />
                    افزودن ردیف جدول
                  </Button>
                )}
              </div>
            )}

            {/* Internal Note Link */}
            {block.type === 'internal_link' && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                {readOnly ? (
                  <button
                    type="button"
                    onClick={() => block.targetNoteId && onOpenNote?.(block.targetNoteId)}
                    className="inline-flex items-center gap-2 text-sm text-blue-700 dark:text-blue-400 hover:underline font-medium"
                  >
                    <Link2 className="w-4 h-4" />
                    <span>
                      {block.linkLabel ||
                        availableNotes.find((n) => n.id === block.targetNoteId)?.title ||
                        'یادداشت پیوندداده‌شده'}
                    </span>
                  </button>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                    <CustomSelect
                      value={block.targetNoteId ?? ''}
                      onChange={(val) => {
                        const chosen = availableNotes.find((n) => n.id === val);
                        updateBlock(block.id, (b) => ({
                          ...b,
                          targetNoteId: val,
                          linkLabel: b.linkLabel || chosen?.title || '',
                        }));
                      }}
                      options={[
                        { value: '', label: 'انتخاب یادداشت مجاز...' },
                        ...availableNotes.map((n) => ({ value: n.id, label: `${n.noteCode} · ${n.title}` })),
                      ]}
                    />
                    <OceanInput
                      value={block.linkLabel ?? ''}
                      onChange={(e) => updateBlock(block.id, (b) => ({ ...b, linkLabel: e.target.value }))}
                      placeholder="برچسب نمایشی پیوند..."
                    />
                  </div>
                )}
              </div>
            )}

            {/* DAM Asset Reference */}
            {block.type === 'asset_ref' && (
              <div className="space-y-2">
                {!readOnly && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <CustomSelect
                      value={block.assetId ?? ''}
                      onChange={(val) => updateBlock(block.id, (b) => ({ ...b, assetId: val }))}
                      options={[
                        { value: '', label: 'انتخاب دارایی از کتابخانه DAM...' },
                        ...availableAssets.map((a) => ({
                          value: a.id,
                          label: `${a.assetCode} · ${a.title}`,
                        })),
                      ]}
                    />
                    <OceanInput
                      value={block.caption ?? ''}
                      onChange={(e) => updateBlock(block.id, (b) => ({ ...b, caption: e.target.value }))}
                      placeholder="توضیح / کپشن دارایی..."
                    />
                  </div>
                )}
                {block.assetId && (() => {
                  const asset = availableAssets.find((a) => a.id === block.assetId);
                  if (!asset) {
                    return (
                      <div className="text-xs text-rose-600 dark:text-rose-400">
                        دارایی انتخاب‌شده در دسترس نیست یا مجوز مشاهده آن را ندارید.
                      </div>
                    );
                  }
                  return (
                    <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileImage className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                            {asset.title}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {asset.assetCode} · {ASSET_AVAILABILITY_LABELS[asset.availabilityStatus]}
                            {block.caption ? ` · ${block.caption}` : ''}
                          </div>
                        </div>
                      </div>
                      {onOpenAsset && (
                        <Button size="sm" variant="secondary" onClick={() => onOpenAsset(asset.id)}>
                          مشاهده در DAM
                        </Button>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Add Block Toolbar */}
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 ml-1">افزودن بلوک:</span>
          {BLOCK_TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.type}
              type="button"
              onClick={() => addBlock(opt.type)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
