import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  FileCheck2,
  History,
  Link2,
  MessageSquare,
  Plus,
  Send,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import {
  OceanField,
  OceanInput,
  OceanPanel,
  OceanStatusBadge,
  OceanTextarea,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { ChatOpsHeader } from '../components/ChatOpsHeaders';
import { CO_DEMO_VIEWERS, useChatOps } from '../useChatOps';
import { DynamicOperationalFieldInput } from './OperationalRecordsPages';
import {
  OPS_ACTION_STATUS_LABELS,
  OPS_ACTION_TYPE_LABELS,
  OPS_EVIDENCE_TYPE_LABELS,
  OPS_LINK_REL_LABELS,
  OPS_PRIORITY_LABELS,
  type OperationalActionStatus,
  type OperationalActionType,
  type OperationalLinkRelationshipType,
  type OperationalRecordEvidence,
} from '../types';

export const OperationalRecordDetailPage: React.FC = () => {
  const { recordId } = useParams<{ recordId: string }>();
  const navigate = useNavigate();
  const co = useChatOps();

  const record = useMemo(
    () => co.authorizedOpsRecords.find((r) => r.id === recordId) ?? null,
    [co.authorizedOpsRecords, recordId]
  );

  const registry = useMemo(
    () => (record ? co.wsRegistries.find((rg) => rg.id === record.registryId) ?? null : null),
    [record, co.wsRegistries]
  );

  const boundSchema = useMemo(
    () => (record ? co.wsSchemaVersions.find((s) => s.id === record.schemaVersionId) ?? null : null),
    [record, co.wsSchemaVersions]
  );

  const availableTransitions = useMemo(
    () =>
      record && boundSchema
        ? boundSchema.transitionDefinitionsSnapshot.filter((t) => t.fromStatus === record.status)
        : [],
    [record, boundSchema]
  );

  const actions = useMemo(
    () => (record ? co.wsOpsActions.filter((a) => a.recordId === record.id) : []),
    [record, co.wsOpsActions]
  );
  const comments = useMemo(
    () => (record ? co.wsOpsComments.filter((c) => c.recordId === record.id) : []),
    [record, co.wsOpsComments]
  );
  const links = useMemo(
    () => (record ? co.wsOpsLinks.filter((l) => l.sourceRecordId === record.id) : []),
    [record, co.wsOpsLinks]
  );
  const evidences = useMemo(
    () => (record ? co.wsOpsEvidences.filter((e) => e.recordId === record.id) : []),
    [record, co.wsOpsEvidences]
  );
  const assignments = useMemo(
    () => (record ? co.wsOpsAssignments.filter((a) => a.recordId === record.id) : []),
    [record, co.wsOpsAssignments]
  );
  const audits = useMemo(
    () => (record ? co.wsOpsAuditEvents.filter((e) => e.recordId === record.id) : []),
    [record, co.wsOpsAuditEvents]
  );

  // Interactive Local States
  const [transitionComment, setTransitionComment] = useState('');
  const [editingFields, setEditingFields] = useState(false);
  const [draftFieldValues, setDraftFieldValues] = useState<Record<string, unknown>>({});

  // Reassign
  const [newAssigneeId, setNewAssigneeId] = useState('usr-2002');
  const [reassignReason, setReassignReason] = useState('');

  // New Action
  const [actionTitle, setActionTitle] = useState('');
  const [actionType, setActionType] = useState<OperationalActionType>('remediation');
  const [actionDue, setActionDue] = useState(co.referenceDate);

  // New Comment
  const [commentText, setCommentText] = useState('');
  const [commentVis, setCommentVis] = useState<'record_team' | 'internal_restricted'>('record_team');

  // New Link
  const [linkTargetRecId, setLinkTargetRecId] = useState('');
  const [linkRelType, setLinkRelType] = useState<OperationalLinkRelationshipType>('related_to');

  // New Evidence
  const [evidenceDamId, setEvidenceDamId] = useState('');

  if (!record || !boundSchema) {
    return (
      <div className="space-y-4">
        <ChatOpsHeader
          domain="operational-records"
          title="پرونده عملیاتی یافت نشد یا دسترسی محدود است"
          subtitle="این پرونده ممکن است متعلق به فضای کاری دیگری باشد یا دارای سطح محرمانگی بالاتر از کاربر فعلی باشد."
        />
        <OceanPanel className="p-8 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-amber-600 mx-auto" />
          <p className="text-sm text-slate-700 dark:text-slate-200">
            دسترسی به پرونده درخواستی برای کاربر فعلی ({co.actorName}) مجاز نیست یا پرونده وجود ندارد.
          </p>
          <Button variant="primary" onClick={() => navigate('/operational-records')}>
            بازگشت به فهرست پرونده‌ها
          </Button>
        </OceanPanel>
      </div>
    );
  }

  const statusDef = boundSchema.statusDefinitionsSnapshot.find((s) => s.key === record.status);

  const handleOpenOrCreateChat = () => {
    const convId = co.createOrOpenLinkedChatForRecord(record.id);
    if (convId) navigate(`/chat?conv=${convId}`);
  };

  return (
    <div className="space-y-5">
      <ChatOpsHeader
        domain="operational-records"
        title={`${record.recordNumber} — ${record.title}`}
        subtitle={`${registry?.name || 'دفتر ثبت'} · متصل به اسکیمای تغییرناپذیر نسخه v${toPersianDigits(boundSchema.versionNumber)} · اولویت ${OPS_PRIORITY_LABELS[record.priority]}`}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleOpenOrCreateChat}
              className="whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-4 h-4 ml-1.5" />
              {record.linkedChatConversationId ? 'ورود به گفتگوی پرونده' : 'ایجاد اتاق گفتگو'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/operational-records')}
              className="whitespace-nowrap shrink-0"
            >
              <ArrowRight className="w-4 h-4 ml-1" />
              بازگشت
            </Button>
          </div>
        }
      />

      {/* Lifecycle Status & Validated Transitions Bar */}
      <OceanPanel className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <OceanStatusBadge tone={statusDef?.tone ?? 'info'} label={statusDef?.label ?? record.status} />
            <span className="text-slate-500">
              اسکیمای ثبت: <strong>v{toPersianDigits(boundSchema.versionNumber)}</strong>
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-500">
              مسئول: <strong>{record.assigneeName || 'تخصیص‌نیافته'}</strong>
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-500 tabular-nums">
              سررسید: <strong>{record.dueAt || 'ندارد'}</strong>
            </span>
            {record.reopenCount > 0 && (
              <>
                <span className="text-slate-400">·</span>
                <span className="text-amber-600 font-semibold">
                  دفعات بازگشایی: {toPersianDigits(record.reopenCount)}
                </span>
              </>
            )}
          </div>

          {boundSchema.workflowPolicySnapshot.requireApprovalOnClose &&
            record.status === 'resolved' &&
            record.workflowApprovedForStatus !== 'closed' && (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => co.requestWorkflowApprovalForRecord(record.id, 'closed')}
                >
                  ارسال برای تأیید گردش کار
                </Button>
                {co.actorIsManager && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => co.approveWorkflowForRecord(record.id, 'closed')}
                  >
                    تأیید گردش کار اختتام
                  </Button>
                )}
              </div>
            )}
        </div>

        {availableTransitions.length > 0 && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center gap-2.5">
            <div className="flex-1">
              <OceanInput
                value={transitionComment}
                onChange={(e) => setTransitionComment(e.target.value)}
                placeholder="توضیح یا دلیل تغییر وضعیت (برای انتقال‌های نیازمند توضیح الزامی است)..."
                aria-label="توضیح تغییر وضعیت پرونده"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {availableTransitions.map((tr) => (
                <Button
                  key={tr.id}
                  size="sm"
                  variant={tr.toStatus === 'closed' || tr.toStatus === 'resolved' ? 'primary' : 'secondary'}
                  onClick={() => {
                    const res = co.transitionOperationalRecordStatus(record.id, tr.toStatus, transitionComment);
                    if (res.ok) setTransitionComment('');
                  }}
                >
                  {tr.label}
                </Button>
              ))}
            </div>
          </div>
        )}
      </OceanPanel>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Main Column: Structured Schema Fields + Operational Actions + Comments */}
        <div className="lg:col-span-8 space-y-5">
          {/* Schema-Bound Fields */}
          <OceanPanel className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                اطلاعات ساختاریافته پرونده (اسکیما v{toPersianDigits(boundSchema.versionNumber)})
              </h2>
              {!editingFields ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setDraftFieldValues({ ...record.fieldValues });
                    setEditingFields(true);
                  }}
                >
                  ویرایش مقادیر
                </Button>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      const res = co.updateRecordFieldValues(record.id, draftFieldValues);
                      if (res.ok) setEditingFields(false);
                    }}
                  >
                    ذخیره
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingFields(false)}>
                    انصراف
                  </Button>
                </div>
              )}
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {record.description}
            </p>

            {editingFields ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {boundSchema.fieldDefinitionsSnapshot.map((field) => (
                  <DynamicOperationalFieldInput
                    key={field.key}
                    field={field}
                    value={draftFieldValues[field.key]}
                    onChange={(val) =>
                      setDraftFieldValues((prev) => ({ ...prev, [field.key]: val }))
                    }
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {boundSchema.fieldDefinitionsSnapshot.map((field) => {
                  const val = record.fieldValues[field.key];
                  const display =
                    val === undefined || val === null || val === ''
                      ? '—'
                      : Array.isArray(val)
                        ? val.join('، ')
                        : typeof val === 'boolean'
                          ? val
                            ? 'بله'
                            : 'خیر'
                          : String(val);
                  return (
                    <div
                      key={field.key}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800"
                    >
                      <div className="text-[11px] text-slate-500">{field.label}</div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1">
                        {display}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </OceanPanel>

          {/* Operational Actions & Idempotent Convert-to-Task */}
          <OceanPanel className="p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-blue-600" />
              اقدامات عملیاتی و اصلاحی ({toPersianDigits(actions.length)})
            </h2>

            <div className="space-y-2">
              {actions.map((act) => (
                <div
                  key={act.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-semibold text-slate-900 dark:text-white">{act.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {OPS_ACTION_TYPE_LABELS[act.actionType]} · مسئول: {act.responsibleUserName || '—'} · سررسید: {act.dueAt || '—'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-32">
                      <CustomSelect
                        value={act.status}
                        onChange={(v) => co.updateOperationalActionStatus(act.id, v as OperationalActionStatus)}
                        options={(['open', 'in_progress', 'completed', 'cancelled'] as OperationalActionStatus[]).map(
                          (st) => ({ value: st, label: OPS_ACTION_STATUS_LABELS[st] })
                        )}
                      />
                    </div>
                    <Button
                      size="sm"
                      variant={act.linkedTaskId ? 'ghost' : 'secondary'}
                      onClick={() => co.convertActionToTaskIdempotent(act.id)}
                      className="whitespace-nowrap shrink-0"
                    >
                      <CheckSquare className="w-3.5 h-3.5 ml-1" />
                      {act.linkedTaskId ? 'متصل به وظیفه' : 'تبدیل به وظیفه'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 items-end">
              <div className="sm:col-span-5">
                <OceanField label="عنوان اقدام جدید">
                  <OceanInput
                    value={actionTitle}
                    onChange={(e) => setActionTitle(e.target.value)}
                    placeholder="مثلاً: تست نهایی پس از تعمیر..."
                  />
                </OceanField>
              </div>
              <div className="sm:col-span-3">
                <OceanField label="نوع اقدام">
                  <CustomSelect
                    value={actionType}
                    onChange={(v) => setActionType(v as OperationalActionType)}
                    options={(['remediation', 'follow_up', 'inspection', 'approval_prep'] as OperationalActionType[]).map(
                      (t) => ({ value: t, label: OPS_ACTION_TYPE_LABELS[t] })
                    )}
                  />
                </OceanField>
              </div>
              <div className="sm:col-span-2">
                <OceanField label="سررسید">
                  <OceanInput type="date" value={actionDue} onChange={(e) => setActionDue(e.target.value)} />
                </OceanField>
              </div>
              <div className="sm:col-span-2">
                <Button
                  size="sm"
                  variant="primary"
                  className="w-full"
                  onClick={() => {
                    if (!actionTitle.trim()) return;
                    co.addOperationalAction({
                      recordId: record.id,
                      actionType,
                      title: actionTitle,
                      description: '',
                      responsibleUserId: record.assigneeUserId || co.actorUserId,
                      dueAt: actionDue,
                    });
                    setActionTitle('');
                  }}
                >
                  <Plus className="w-3.5 h-3.5 ml-1" />
                  افزودن
                </Button>
              </div>
            </div>
          </OceanPanel>

          {/* Operational Record Comments */}
          <OceanPanel className="p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              یادداشت‌های داخلی پرونده ({toPersianDigits(comments.length)})
            </h2>
            <div className="space-y-2">
              {comments.map((cm) => (
                <div
                  key={cm.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {cm.authorName}
                      {cm.visibility === 'internal_restricted' ? ' · یادداشت محدود مدیران' : ''}
                    </span>
                    <span className="tabular-nums">{cm.createdAt.slice(0, 16).replace('T', ' ')}</span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-200">{cm.content}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <div className="flex-1">
                <OceanInput
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="افزودن یادداشت رسمی در پرونده..."
                  aria-label="یادداشت جدید پرونده"
                />
              </div>
              <div className="w-40">
                <CustomSelect
                  value={commentVis}
                  onChange={(v) => setCommentVis(v as 'record_team' | 'internal_restricted')}
                  options={[
                    { value: 'record_team', label: 'تیم پرونده' },
                    { value: 'internal_restricted', label: 'محدود مدیران' },
                  ]}
                />
              </div>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  if (!commentText.trim()) return;
                  co.addRecordComment(record.id, commentText, commentVis);
                  setCommentText('');
                }}
              >
                <Send className="w-3.5 h-3.5 ml-1" />
                ثبت
              </Button>
            </div>
          </OceanPanel>
        </div>

        {/* Right Rail: Assignment, Evidence, Cycle-Safe Links, Audit */}
        <div className="lg:col-span-4 space-y-5">
          {/* Assignment & Transfer */}
          <OceanPanel className="p-4 space-y-3">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-blue-600" />
              ارجاع و سابقه مسئولیت ({toPersianDigits(assignments.length)})
            </h3>
            <div className="space-y-2">
              <CustomSelect
                value={newAssigneeId}
                onChange={setNewAssigneeId}
                options={CO_DEMO_VIEWERS.map((v) => ({ value: v.userId, label: v.name }))}
              />
              <OceanInput
                value={reassignReason}
                onChange={(e) => setReassignReason(e.target.value)}
                placeholder="دلیل ارجاع / انتقال مسئولیت..."
              />
              <Button
                size="sm"
                variant="secondary"
                className="w-full"
                onClick={() => {
                  co.assignOrTransferRecord(record.id, newAssigneeId, reassignReason);
                  setReassignReason('');
                }}
              >
                ثبت ارجاع جدید
              </Button>
            </div>
            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
              {assignments.map((asg) => (
                <div key={asg.id}>
                  <strong>{asg.assignedUserName}</strong> ({asg.endedAt ? 'قبلی' : 'فعلی'}) — {asg.reason || 'ارجاع'}
                </div>
              ))}
            </div>
          </OceanPanel>

          {/* Evidence References (DAM / Forms / Meetings) */}
          <OceanPanel className="p-4 space-y-3">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <FileCheck2 className="w-4 h-4 text-blue-600" />
              مدارک و شواهد متصل ({toPersianDigits(evidences.length)})
            </h3>
            <div className="space-y-1.5">
              {evidences.map((ev) => (
                <div
                  key={ev.id}
                  className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs space-y-0.5"
                >
                  <div className="font-medium text-slate-900 dark:text-white">{ev.sourceLabel}</div>
                  <div className="text-[11px] text-slate-500">
                    {OPS_EVIDENCE_TYPE_LABELS[ev.evidenceType]} · {ev.addedByName}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <CustomSelect
                  value={evidenceDamId}
                  onChange={setEvidenceDamId}
                  options={[
                    { value: '', label: 'انتخاب دارایی از DAM...' },
                    ...co.wsDamAssets.map((a) => ({ value: a.id, label: a.title })),
                  ]}
                />
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  const asset = co.wsDamAssets.find((a) => a.id === evidenceDamId);
                  if (!asset) return;
                  co.addRecordEvidence({
                    recordId: record.id,
                    evidenceType: 'dam_asset',
                    sourceModule: 'dam',
                    sourceEntityType: 'digital_asset',
                    sourceEntityId: asset.id,
                    sourceLabel: `${asset.assetCode || asset.id} — ${asset.title}`,
                  });
                  setEvidenceDamId('');
                }}
              >
                پیوست
              </Button>
            </div>
          </OceanPanel>

          {/* Cycle-Safe Record Relationships */}
          <OceanPanel className="p-4 space-y-3">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Link2 className="w-4 h-4 text-blue-600" />
              پیوند با سوابق مرتبط ({toPersianDigits(links.length)})
            </h3>
            <div className="space-y-1.5">
              {links.map((lk) => (
                <div key={lk.id} className="text-xs flex items-center justify-between gap-2">
                  <span className="text-slate-700 dark:text-slate-200 truncate">
                    {OPS_LINK_REL_LABELS[lk.relationshipType]} {lk.targetLabel}
                  </span>
                </div>
              ))}
            </div>
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <CustomSelect
                value={linkRelType}
                onChange={(v) => setLinkRelType(v as OperationalLinkRelationshipType)}
                options={(['related_to', 'parent_of', 'depends_on', 'caused_by', 'follow_up_to'] as OperationalLinkRelationshipType[]).map(
                  (r) => ({ value: r, label: OPS_LINK_REL_LABELS[r] })
                )}
              />
              <CustomSelect
                value={linkTargetRecId}
                onChange={setLinkTargetRecId}
                options={[
                  { value: '', label: 'انتخاب پرونده مقصد...' },
                  ...co.authorizedOpsRecords
                    .filter((r) => r.id !== record.id)
                    .map((r) => ({ value: r.id, label: `${r.recordNumber} — ${r.title.slice(0, 26)}` })),
                ]}
              />
              <Button
                size="sm"
                variant="secondary"
                className="w-full"
                onClick={() => {
                  const target = co.authorizedOpsRecords.find((r) => r.id === linkTargetRecId);
                  if (!target) return;
                  co.addRecordLink({
                    sourceRecordId: record.id,
                    targetEntityType: 'operational_record',
                    targetEntityId: target.id,
                    targetLabel: `${target.recordNumber} — ${target.title}`,
                    relationshipType: linkRelType,
                  });
                  setLinkTargetRecId('');
                }}
              >
                ثبت پیوند (بدون چرخه)
              </Button>
            </div>
          </OceanPanel>

          {/* Audit Timeline */}
          <OceanPanel className="p-4 space-y-2.5">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <History className="w-4 h-4 text-blue-600" />
              خط زمانی ممیزی ({toPersianDigits(audits.length)})
            </h3>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {audits.map((au) => (
                <div key={au.id} className="text-[11px] border-b border-slate-100 dark:border-slate-800 pb-1.5 last:border-b-0">
                  <div className="text-slate-800 dark:text-slate-200">{au.changeSummary}</div>
                  <div className="text-slate-400 mt-0.5 tabular-nums">
                    {au.actorName} · {au.occurredAt.slice(0, 16).replace('T', ' ')}
                  </div>
                </div>
              ))}
            </div>
          </OceanPanel>
        </div>
      </div>
    </div>
  );
};
