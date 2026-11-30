import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Archive,
  Bookmark,
  CheckCheck,
  CheckSquare,
  Download,
  Edit3,
  FileImage,
  Flag,
  Hash,
  History,
  Link2,
  Lock,
  MessageCircle,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { Checkbox } from '../../../components/ui/Checkbox';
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
import {
  CHAT_ACCESS_TYPE_LABELS,
  CHAT_CONVERSATION_TYPE_LABELS,
  CHAT_MEMBER_ROLE_LABELS,
  CHAT_POSTING_POLICY_LABELS,
  type ChatChannelAccessType,
  type ChatConversation,
  type ChatMessage,
  type ChatPostingPolicy,
} from '../types';

const QUICK_REACTIONS = ['✅', '👍', '👀', '🎯'];

/* ==================== 1. MAIN CHAT WORKSPACE PAGE (/chat) ==================== */

export const ChatWorkspacePage: React.FC = () => {
  const co = useChatOps();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedConvId = searchParams.get('conv');

  const [selectedConvId, setSelectedConvId] = useState<string>(
    () => requestedConvId || co.authorizedConversations[0]?.id || ''
  );
  const [convFilter, setConvFilter] = useState<'all' | 'channel' | 'group' | 'direct' | 'source_linked'>('all');
  const [composerText, setComposerText] = useState('');
  const [mentionUserId, setMentionUserId] = useState<string>('');
  const [attachDamId, setAttachDamId] = useState<string>('');
  const [attachRecordId, setAttachRecordId] = useState<string>('');
  const [activeThreadParentId, setActiveThreadParentId] = useState<string | null>(null);
  const [threadReplyText, setThreadReplyText] = useState('');
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [showRevisionsForId, setShowRevisionsForId] = useState<string | null>(null);
  const [showNewDmModal, setShowNewDmModal] = useState(false);
  const [dmTargetUserId, setDmTargetUserId] = useState<string>(
    CO_DEMO_VIEWERS.find((v) => v.userId !== co.actorUserId)?.userId || 'usr-2002'
  );
  const [rightPanelTab, setRightPanelTab] = useState<'thread' | 'info'>('info');

  // Keep selectedConvId authorized whenever viewer or workspace switches!
  useEffect(() => {
    if (requestedConvId && co.authorizedConversations.some((c) => c.id === requestedConvId)) {
      setSelectedConvId(requestedConvId);
      return;
    }
    if (!co.authorizedConversations.some((c) => c.id === selectedConvId)) {
      setSelectedConvId(co.authorizedConversations[0]?.id || '');
      setActiveThreadParentId(null);
    }
  }, [requestedConvId, co.authorizedConversations, selectedConvId]);

  const activeConv = useMemo(
    () => co.authorizedConversations.find((c) => c.id === selectedConvId) ?? null,
    [co.authorizedConversations, selectedConvId]
  );

  const activeChannelConfig = useMemo(
    () => (activeConv ? co.wsChannelConfigs.find((cfg) => cfg.conversationId === activeConv.id) ?? null : null),
    [activeConv, co.wsChannelConfigs]
  );

  const activeMembers = useMemo(
    () =>
      activeConv
        ? co.wsChatMembers.filter((m) => m.conversationId === activeConv.id)
        : [],
    [activeConv, co.wsChatMembers]
  );

  const filteredConversations = useMemo(
    () =>
      co.authorizedConversations.filter((c) =>
        convFilter === 'all' ? true : c.conversationType === convFilter
      ),
    [co.authorizedConversations, convFilter]
  );

  const convMessages = useMemo(
    () =>
      activeConv
        ? co.authorizedMessages
            .filter((m) => m.conversationId === activeConv.id)
            .sort((a, b) => a.sequenceNumber - b.sequenceNumber)
        : [],
    [activeConv, co.authorizedMessages]
  );

  const rootMessages = useMemo(
    () => convMessages.filter((m) => m.parentMessageId === null),
    [convMessages]
  );

  const repliesByParentId = useMemo(() => {
    const map: Record<string, ChatMessage[]> = {};
    for (const m of convMessages) {
      if (m.parentMessageId) {
        if (!map[m.parentMessageId]) map[m.parentMessageId] = [];
        map[m.parentMessageId].push(m);
      }
    }
    return map;
  }, [convMessages]);

  const pinnedInActiveConv = useMemo(
    () => (activeConv ? co.wsPinnedMessages.filter((p) => p.conversationId === activeConv.id) : []),
    [activeConv, co.wsPinnedMessages]
  );

  const postPermission = useMemo(
    () => (activeConv ? co.canPostInConversation(activeConv.id) : { allowed: false, reasonFa: 'گفتگویی انتخاب نشده است.' }),
    [activeConv, co]
  );

  const handleSelectConversation = (conv: ChatConversation) => {
    setSelectedConvId(conv.id);
    setActiveThreadParentId(null);
    setRightPanelTab('info');
    if (searchParams.get('conv')) {
      setSearchParams({});
    }
    co.markConversationRead(conv.id);
  };

  const handleSendMainMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !composerText.trim()) return;
    const linkedRec = attachRecordId
      ? co.authorizedOpsRecords.find((r) => r.id === attachRecordId)
      : null;
    const res = co.sendMessage({
      conversationId: activeConv.id,
      content: composerText,
      mentionUserIds: mentionUserId ? [mentionUserId] : [],
      damAssetId: attachDamId || null,
      entityLink: linkedRec
        ? {
            targetModule: 'operational_records',
            targetEntityType: 'operational_record',
            targetEntityId: linkedRec.id,
            targetLabel: `${linkedRec.recordNumber} — ${linkedRec.title}`,
            relationshipType: 'discusses',
          }
        : null,
    });
    if (res.ok) {
      setComposerText('');
      setMentionUserId('');
      setAttachDamId('');
      setAttachRecordId('');
    }
  };

  const handleSendThreadReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !activeThreadParentId || !threadReplyText.trim()) return;
    const res = co.sendMessage({
      conversationId: activeConv.id,
      content: threadReplyText,
      parentMessageId: activeThreadParentId,
    });
    if (res.ok) {
      setThreadReplyText('');
    }
  };

  const handleStartDm = () => {
    const res = co.startOrOpenDirectConversation(dmTargetUserId);
    if (res.ok && res.conversationId) {
      setSelectedConvId(res.conversationId);
      setShowNewDmModal(false);
    }
  };

  const activeThreadParent = activeThreadParentId
    ? convMessages.find((m) => m.id === activeThreadParentId) ?? null
    : null;
  const activeThreadReplies = activeThreadParentId ? repliesByParentId[activeThreadParentId] ?? [] : [];

  return (
    <div className="space-y-4">
      <ChatOpsHeader
        domain="chat"
        title="ارتباطات و گفتگوی تیمی (Chat 2.0)"
        subtitle="گفتگوهای مستقیم خصوصی، گروه‌ها، کانال‌های موضوعی و اتاق‌های متصل به پرونده‌های کاری با رشته‌گفتگو و پیوند بین‌ماژولی."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowNewDmModal((v) => !v)}
              className="whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4 ml-1.5" />
              گفتگوی مستقیم جدید
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate('/chat/channels')}
              className="whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 ml-1.5" />
              کانال / گروه جدید
            </Button>
          </div>
        }
      />

      {/* Quick Start Direct Conversation Inline Panel */}
      {showNewDmModal && (
        <OceanPanel className="p-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex-1 min-w-[220px]">
              <OceanField label="شروع یا باز کردن گفتگوی مستقیم ۱ به ۱ (بدون ایجاد مکالمه تکراری)">
                <CustomSelect
                  value={dmTargetUserId}
                  onChange={setDmTargetUserId}
                  options={CO_DEMO_VIEWERS.filter((v) => v.userId !== co.actorUserId).map((v) => ({
                    value: v.userId,
                    label: `${v.name} · ${v.roleLabel}`,
                  }))}
                />
              </OceanField>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="primary" size="sm" onClick={handleStartDm}>
                باز کردن گفتگوی مستقیم
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setShowNewDmModal(false)}>
                بستن
              </Button>
            </div>
          </div>
        </OceanPanel>
      )}

      {/* 3-Pane Specialist Messenger Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Pane 1: Authorized Conversations Sidebar */}
        <OceanPanel className="lg:col-span-3 p-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              گفتگوهای مجاز ({toPersianDigits(co.authorizedConversations.length)})
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              خوانده‌نشده: {toPersianDigits(co.chatReport.unreadForViewerTotal)}
            </span>
          </div>

          <CustomSelect
            value={convFilter}
            onChange={(v) => setConvFilter(v as typeof convFilter)}
            options={[
              { value: 'all', label: 'همه گفتگوهای مجاز' },
              { value: 'channel', label: 'کانال‌های تیمی و موضوعی' },
              { value: 'group', label: 'گفتگوهای گروهی' },
              { value: 'direct', label: 'گفتگوهای مستقیم (۱ به ۱)' },
              { value: 'source_linked', label: 'متصل به رکوردهای کاری' },
            ]}
          />

          <div className="space-y-1.5 max-h-[430px] overflow-y-auto pl-0.5" data-testid="chat-conversation-list">
            {filteredConversations.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                هیچ گفتگوی مجازی در این دسته یافت نشد.
              </p>
            ) : (
              filteredConversations.map((conv) => {
                const isSelected = conv.id === activeConv?.id;
                const unread = co.chatUnreadByConvId[conv.id];
                const cfg = co.wsChannelConfigs.find((x) => x.conversationId === conv.id);
                const isPrivate =
                  conv.conversationType === 'direct' || cfg?.accessType === 'private_membership';
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv)}
                    className={`w-full text-right p-2.5 rounded-xl border transition-colors ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
                        : 'border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isPrivate ? (
                          <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        ) : conv.conversationType === 'group' ? (
                          <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                        ) : conv.conversationType === 'source_linked' ? (
                          <Link2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <Hash className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        )}
                        <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {conv.name}
                        </span>
                      </div>
                      {unread && unread.unreadTotal > 0 && (
                        <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-blue-600 text-white text-[11px] font-bold tabular-nums shrink-0">
                          {toPersianDigits(unread.unreadTotal)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="truncate">
                        {CHAT_CONVERSATION_TYPE_LABELS[conv.conversationType]}
                        {conv.status !== 'active' ? ` · ${conv.status === 'archived' ? 'بایگانی' : 'فقط خواندنی'}` : ''}
                      </span>
                      {unread && unread.unreadMentions > 0 && (
                        <span className="text-amber-600 dark:text-amber-400 font-semibold shrink-0">
                          @{toPersianDigits(unread.unreadMentions)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </OceanPanel>

        {/* Pane 2: Active Message Stream & Composer */}
        <OceanPanel className="lg:col-span-6 p-4 flex flex-col h-[550px]">
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 text-slate-500">
              <MessageSquare className="w-10 h-10 mb-2 opacity-40" />
              <p className="text-sm font-medium">یک گفتگو را از فهرست سمت راست انتخاب کنید.</p>
            </div>
          ) : (
            <>
              {/* Conversation Top Bar */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                      {activeConv.name}
                    </h2>
                    <OceanStatusBadge
                      tone={
                        activeConv.status === 'active'
                          ? 'success'
                          : activeConv.status === 'read_only'
                            ? 'warning'
                            : 'neutral'
                      }
                      label={
                        activeConv.status === 'active'
                          ? 'فعال'
                          : activeConv.status === 'read_only'
                            ? 'فقط خواندنی'
                            : 'بایگانی‌شده'
                      }
                    />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {activeConv.description || CHAT_CONVERSATION_TYPE_LABELS[activeConv.conversationType]}
                    {activeChannelConfig
                      ? ` · ${CHAT_ACCESS_TYPE_LABELS[activeChannelConfig.accessType]} · ${CHAT_POSTING_POLICY_LABELS[activeChannelConfig.postingPolicy]}`
                      : ''}
                  </p>
                  {activeConv.sourceModule === 'operational_records' && activeConv.sourceEntityId && (
                    <button
                      type="button"
                      onClick={() => navigate(`/operational-records/${activeConv.sourceEntityId}`)}
                      className="inline-flex items-center gap-1 mt-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      باز کردن پرونده متصل: {activeConv.sourceEntityLabel || activeConv.sourceEntityId}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => co.markConversationRead(activeConv.id)}
                    className="whitespace-nowrap shrink-0"
                  >
                    <CheckCheck className="w-4 h-4 ml-1" />
                    خوانده شد
                  </Button>
                </div>
              </div>

              {/* Pinned Messages Banner */}
              {pinnedInActiveConv.length > 0 && (
                <div className="mt-3 px-3 py-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60 text-xs flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0 text-amber-900 dark:text-amber-200">
                    <Pin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      پین‌شده ({toPersianDigits(pinnedInActiveConv.length)}):{' '}
                      {convMessages.find((m) => m.id === pinnedInActiveConv[0].messageId)?.content.slice(0, 80)}
                    </span>
                  </div>
                </div>
              )}

              {/* Message Stream */}
              <div className="flex-1 overflow-y-auto py-3 space-y-2.5 min-h-0" data-testid="chat-message-stream">
                {rootMessages.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">
                    هنوز پیامی در این گفتگو ثبت نشده است.
                  </p>
                ) : (
                  rootMessages.map((msg) => {
                    const replies = repliesByParentId[msg.id] ?? [];
                    const reactions = co.wsMessageReactions.filter((r) => r.messageId === msg.id);
                    const groupedReactions = QUICK_REACTIONS.map((key) => ({
                      key,
                      count: reactions.filter((r) => r.reactionKey === key).length,
                      mine: reactions.some((r) => r.reactionKey === key && r.userId === co.actorUserId),
                    }));
                    const assetLinks = co.wsAssetLinks.filter((a) => a.messageId === msg.id);
                    const entityLinks = co.wsEntityLinks.filter((e) => e.messageId === msg.id);
                    const revisions = co.wsMessageRevisions.filter((r) => r.messageId === msg.id);
                    const isPinned = pinnedInActiveConv.some((p) => p.messageId === msg.id);
                    const isSaved = co.viewerSavedMessages.some((s) => s.messageId === msg.id);
                    const isTombstone = msg.status === 'deleted' || msg.status === 'moderated';

                    return (
                      <div
                        key={msg.id}
                        className="p-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-[var(--tadbir-glass-surface)] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {msg.senderName}
                            </span>
                            <span className="text-slate-400 tabular-nums">
                              #{toPersianDigits(msg.sequenceNumber)} · {msg.createdAt.slice(0, 16).replace('T', ' ')}
                            </span>
                            {msg.status === 'edited' && (
                              <span className="text-[11px] text-slate-500">(ویرایش‌شده)</span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label={`پاسخ رشته‌ای به پیام ${msg.sequenceNumber}`}
                              onClick={() => {
                                setActiveThreadParentId(msg.id);
                                setRightPanelTab('thread');
                              }}
                              className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="باز کردن رشته‌گفتگو"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`پین پیام ${msg.sequenceNumber}`}
                              onClick={() => co.togglePinMessage(activeConv.id, msg.id)}
                              className={`p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 ${
                                isPinned ? 'text-amber-600' : 'text-slate-500'
                              }`}
                              title="پین در گفتگو"
                            >
                              <Pin className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`ذخیره شخصی پیام ${msg.sequenceNumber}`}
                              onClick={() => co.toggleSaveMessage(activeConv.id, msg.id)}
                              className={`p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 ${
                                isSaved ? 'text-blue-600' : 'text-slate-500'
                              }`}
                              title="ذخیره شخصی"
                            >
                              <Bookmark className="w-3.5 h-3.5" />
                            </button>
                            {!isTombstone && (
                              <>
                                <button
                                  type="button"
                                  aria-label={`تبدیل پیام ${msg.sequenceNumber} به وظیفه`}
                                  onClick={() => co.convertMessageToTaskIdempotent(msg.id)}
                                  className={`p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 ${
                                    msg.convertedTaskId ? 'text-emerald-600' : 'text-slate-500'
                                  }`}
                                  title="تبدیل پیام به وظیفه (یکتا)"
                                >
                                  <CheckSquare className="w-3.5 h-3.5" />
                                </button>
                                {(msg.senderUserId === co.actorUserId ||
                                  (co.actorIsManager && co.settings.allowMessageEditPolicy === 'owner_and_moderator')) && (
                                  <button
                                    type="button"
                                    aria-label={`ویرایش پیام ${msg.sequenceNumber}`}
                                    onClick={() => {
                                      setEditingMsgId(msg.id);
                                      setEditingText(msg.content);
                                    }}
                                    className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                                    title="ویرایش پیام"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {(msg.senderUserId === co.actorUserId || co.actorIsManager) && (
                                  <button
                                    type="button"
                                    aria-label={`حذف پیام ${msg.sequenceNumber}`}
                                    onClick={() => co.deleteMessageTombstone(msg.id)}
                                    className="p-1 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                    title="حذف با حفظ سنگ‌قبر و رشته‌گفتگو"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  aria-label={`گزارش تعدیل پیام ${msg.sequenceNumber}`}
                                  onClick={() =>
                                    co.reportMessageForModeration(
                                      activeConv.id,
                                      msg.id,
                                      'نیازمند بازبینی محتوایی توسط مدیر کانال'
                                    )
                                  }
                                  className="p-1 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                  title="گزارش برای تعدیل"
                                >
                                  <Flag className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Body or Inline Edit or Tombstone */}
                        {editingMsgId === msg.id ? (
                          <div className="space-y-2">
                            <OceanTextarea
                              rows={2}
                              value={editingText}
                              onChange={(e) => setEditingText(e.target.value)}
                            />
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => {
                                  const r = co.editMessage(msg.id, editingText, 'اصلاح متن توسط کاربر');
                                  if (r.ok) setEditingMsgId(null);
                                }}
                              >
                                ذخیره ویرایش
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => setEditingMsgId(null)}>
                                انصراف
                              </Button>
                            </div>
                          </div>
                        ) : isTombstone ? (
                          <p className="text-xs italic text-slate-400 dark:text-slate-500">
                            {msg.status === 'moderated'
                              ? `[پیام توسط مدیر تعدیل شد${msg.moderatedReason ? `: ${msg.moderatedReason}` : ''}]`
                              : '[این پیام حذف شده است — سنگ‌قبر جهت حفظ ساختار رشته‌گفتگو باقی ماند]'}
                          </p>
                        ) : (
                          <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-wrap">
                            {msg.content}
                          </p>
                        )}

                        {/* Linked DAM Assets & Cross-Module Entities */}
                        {(assetLinks.length > 0 || entityLinks.length > 0 || msg.convertedTaskId) && (
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                            {assetLinks.map((al) => {
                              const asset = co.wsDamAssets.find((a) => a.id === al.assetId);
                              return (
                                <span
                                  key={al.id}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                                >
                                  <FileImage className="w-3.5 h-3.5 text-blue-600" />
                                  دارایی DAM: {asset ? asset.title : al.assetId}
                                </span>
                              );
                            })}
                            {entityLinks.map((el) => (
                              <button
                                key={el.id}
                                type="button"
                                onClick={() => {
                                  if (el.targetModule === 'operational_records') {
                                    navigate(`/operational-records/${el.targetEntityId}`);
                                  } else if (el.targetModule === 'tasks') {
                                    navigate('/tasks');
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:underline"
                              >
                                <Link2 className="w-3.5 h-3.5" />
                                {el.targetLabel}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Footer: Reactions, Thread Replies Count, Revision History */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                          <div className="flex items-center gap-1">
                            {groupedReactions.map((gr) => (
                              <button
                                key={gr.key}
                                type="button"
                                onClick={() => co.toggleReaction(msg.id, gr.key)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs border transition-colors ${
                                  gr.mine
                                    ? 'border-blue-400 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                              >
                                <span>{gr.key}</span>
                                {gr.count > 0 && <span className="tabular-nums">{toPersianDigits(gr.count)}</span>}
                              </button>
                            ))}
                          </div>

                          <div className="flex items-center gap-3 text-xs">
                            {revisions.length > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setShowRevisionsForId((cur) => (cur === msg.id ? null : msg.id))
                                }
                                className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                              >
                                <History className="w-3.5 h-3.5" />
                                سابقه ویرایش ({toPersianDigits(revisions.length)})
                              </button>
                            )}
                            {replies.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveThreadParentId(msg.id);
                                  setRightPanelTab('thread');
                                }}
                                className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400 hover:underline"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                {toPersianDigits(replies.length)} پاسخ در رشته
                              </button>
                            )}
                          </div>
                        </div>

                        {showRevisionsForId === msg.id && revisions.length > 0 && (
                          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1.5">
                            <div className="font-semibold text-slate-700 dark:text-slate-200">
                              نسخه‌های پیشین پیام (تغییرناپذیر):
                            </div>
                            {revisions.map((rev) => (
                              <div key={rev.id} className="text-slate-600 dark:text-slate-300">
                                نسخه {toPersianDigits(rev.revisionNumber)} ({rev.changedByName}): «{rev.previousContent}»
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSendMainMessage}
                className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5"
              >
                {!postPermission.allowed ? (
                  <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 rounded-xl">
                    {postPermission.reasonFa}
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <CustomSelect
                        value={mentionUserId}
                        onChange={setMentionUserId}
                        options={[
                          { value: '', label: 'بدون @اشاره' },
                          ...CO_DEMO_VIEWERS.map((v) => ({ value: v.userId, label: `@${v.name}` })),
                        ]}
                      />
                      <CustomSelect
                        value={attachDamId}
                        onChange={setAttachDamId}
                        options={[
                          { value: '', label: 'بدون پیوست DAM' },
                          ...co.wsDamAssets.map((a) => ({ value: a.id, label: `DAM: ${a.title}` })),
                        ]}
                      />
                      <CustomSelect
                        value={attachRecordId}
                        onChange={setAttachRecordId}
                        options={[
                          { value: '', label: 'بدون پیوند پرونده عملیاتی' },
                          ...co.authorizedOpsRecords.map((r) => ({
                            value: r.id,
                            label: `${r.recordNumber} · ${r.title.slice(0, 26)}`,
                          })),
                        ]}
                      />
                    </div>
                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <OceanTextarea
                          rows={2}
                          value={composerText}
                          onChange={(e) => setComposerText(e.target.value)}
                          placeholder="پیام خود را بنویسید..."
                          aria-label="متن پیام جدید"
                        />
                      </div>
                      <Button type="submit" variant="primary" size="md" className="whitespace-nowrap shrink-0">
                        <Send className="w-4 h-4 ml-1.5" />
                        ارسال
                      </Button>
                    </div>
                  </>
                )}
              </form>
            </>
          )}
        </OceanPanel>

        {/* Pane 3: Thread Drawer OR Conversation Details & Members */}
        <OceanPanel className="lg:col-span-3 p-4 space-y-4">
          <div className="flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
            <button
              type="button"
              onClick={() => setRightPanelTab('info')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                rightPanelTab === 'info'
                  ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              اعضا و مشخصات
            </button>
            <button
              type="button"
              onClick={() => setRightPanelTab('thread')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                rightPanelTab === 'thread'
                  ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              رشته‌گفتگو {activeThreadParent ? `(${toPersianDigits(activeThreadReplies.length)})` : ''}
            </button>
          </div>

          {rightPanelTab === 'thread' ? (
            !activeThreadParent ? (
              <p className="text-xs text-slate-500 text-center py-6">
                برای مشاهده یا ارسال پاسخ رشته‌ای، روی آیکون رشته‌گفتگو در کنار هر پیام کلیک کنید.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    پیام والد (#{toPersianDigits(activeThreadParent.sequenceNumber)})
                  </span>
                  <button
                    type="button"
                    aria-label="بستن رشته‌گفتگو"
                    onClick={() => setActiveThreadParentId(null)}
                    className="p-1 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-700 dark:text-slate-200">
                  <div className="font-semibold mb-1">{activeThreadParent.senderName}</div>
                  {activeThreadParent.status === 'deleted' ? (
                    <span className="italic text-slate-400">[پیام والد حذف شده — رشته‌گفتگو محفوظ است]</span>
                  ) : (
                    activeThreadParent.content
                  )}
                </div>

                <div className="space-y-2 max-h-[260px] overflow-y-auto">
                  {activeThreadReplies.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-slate-500">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {rep.senderName}
                        </span>
                        <span className="tabular-nums">#{toPersianDigits(rep.sequenceNumber)}</span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-200">{rep.content}</p>
                    </div>
                  ))}
                </div>

                {postPermission.allowed && (
                  <form onSubmit={handleSendThreadReply} className="space-y-2">
                    <OceanTextarea
                      rows={2}
                      value={threadReplyText}
                      onChange={(e) => setThreadReplyText(e.target.value)}
                      placeholder="پاسخ در این رشته..."
                      aria-label="متن پاسخ رشته‌گفتگو"
                    />
                    <Button type="submit" variant="primary" size="sm" className="w-full">
                      ارسال پاسخ رشته‌ای
                    </Button>
                  </form>
                )}
              </div>
            )
          ) : !activeConv ? null : (
            <div className="space-y-4">
              <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <div>نوع: {CHAT_CONVERSATION_TYPE_LABELS[activeConv.conversationType]}</div>
                {activeChannelConfig && (
                  <>
                    <div>کد کانال: {activeChannelConfig.channelCode}</div>
                    <div>دسترسی: {CHAT_ACCESS_TYPE_LABELS[activeChannelConfig.accessType]}</div>
                    <div>سیاست ارسال: {CHAT_POSTING_POLICY_LABELS[activeChannelConfig.postingPolicy]}</div>
                  </>
                )}
              </div>

              {co.actorIsManager && activeConv.conversationType !== 'direct' && (
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      co.updateConversationStatus(
                        activeConv.id,
                        activeConv.status === 'read_only' ? 'active' : 'read_only'
                      )
                    }
                  >
                    {activeConv.status === 'read_only' ? 'رفع قفل ارسال' : 'تبدیل به فقط خواندنی'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      co.updateConversationStatus(
                        activeConv.id,
                        activeConv.status === 'archived' ? 'active' : 'archived'
                      )
                    }
                  >
                    <Archive className="w-3.5 h-3.5 ml-1" />
                    {activeConv.status === 'archived' ? 'بازگردانی' : 'بایگانی'}
                  </Button>
                </div>
              )}

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                  اعضای گفتگو ({toPersianDigits(activeMembers.filter((m) => m.membershipStatus === 'active').length)})
                </h3>
                <div className="space-y-1.5">
                  {activeMembers.map((mem) => (
                    <div
                      key={mem.id}
                      className="flex items-center justify-between gap-2 text-xs py-1.5 px-2 rounded-lg bg-slate-50 dark:bg-slate-800/50"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 dark:text-white truncate">
                          {mem.userName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {CHAT_MEMBER_ROLE_LABELS[mem.membershipRole]}
                          {mem.membershipStatus !== 'active' ? ' · عضویت پایان‌یافته' : ''}
                        </div>
                      </div>
                      {co.actorIsManager &&
                        activeConv.conversationType !== 'direct' &&
                        mem.membershipStatus === 'active' &&
                        mem.membershipRole !== 'owner' && (
                          <button
                            type="button"
                            aria-label={`حذف عضو ${mem.userName}`}
                            onClick={() => co.removeConversationMember(activeConv.id, mem.id)}
                            className="p-1 text-slate-400 hover:text-rose-600"
                            title="پایان عضویت (با حفظ سابقه پیام)"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                          </button>
                        )}
                    </div>
                  ))}
                </div>

                {co.actorIsManager && activeConv.conversationType !== 'direct' && (
                  <div className="pt-2 space-y-1.5">
                    {CO_DEMO_VIEWERS.filter(
                      (v) =>
                        !activeMembers.some(
                          (m) => m.userId === v.userId && m.membershipStatus === 'active'
                        )
                    ).map((candidate) => (
                      <Button
                        key={candidate.userId}
                        size="sm"
                        variant="ghost"
                        className="w-full justify-start text-xs"
                        onClick={() => co.addConversationMember(activeConv.id, candidate.userId)}
                      >
                        <UserPlus className="w-3.5 h-3.5 ml-1.5" />
                        افزودن {candidate.name}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </OceanPanel>
      </div>
    </div>
  );
};

/* ==================== 2. CHANNELS & GROUPS DIRECTORY (/chat/channels) ==================== */

export const ChatChannelsAdminPage: React.FC = () => {
  const co = useChatOps();
  const navigate = useNavigate();

  const [convType, setConvType] = useState<'channel' | 'group'>('channel');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [accessType, setAccessType] = useState<ChatChannelAccessType>('workspace_public');
  const [postingPolicy, setPostingPolicy] = useState<ChatPostingPolicy>('all_members');
  const [selectedMembers, setSelectedMembers] = useState<string[]>(['usr-1001', 'usr-2002']);

  const nonDirectConvs = useMemo(
    () => co.authorizedConversations.filter((c) => c.conversationType !== 'direct'),
    [co.authorizedConversations]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = co.createGroupOrChannel({
      conversationType: convType,
      name,
      description,
      accessType,
      postingPolicy,
      memberUserIds: selectedMembers,
    });
    if (res.ok && res.conversationId) {
      setName('');
      setDescription('');
      navigate(`/chat?conv=${res.conversationId}`);
    }
  };

  return (
    <div className="space-y-5">
      <ChatOpsHeader
        domain="chat"
        title="مدیریت کانال‌ها، گروه‌ها و سیاست دسترسی"
        subtitle="ایجاد کانال عمومی یا خصوصی، تعیین سیاست ارسال (همه اعضا / فقط مدیران / فقط خواندنی) و مدیریت اعضا."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <OceanPanel className="lg:col-span-5 p-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
            ایجاد کانال یا گروه جدید
          </h2>
          <form onSubmit={handleCreate} className="space-y-3.5">
            <OceanField label="نوع گفتگو">
              <CustomSelect
                value={convType}
                onChange={(v) => setConvType(v as 'channel' | 'group')}
                options={[
                  { value: 'channel', label: 'کانال تیمی / موضوعی (با سیاست دسترسی و ارسال)' },
                  { value: 'group', label: 'گفتگوی گروهی چندنفره' },
                ]}
              />
            </OceanField>
            <OceanField label="نام کانال یا گروه" required>
              <OceanInput
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثلاً: هماهنگی تحویل پروژه آذر"
              />
            </OceanField>
            <OceanField label="توضیحات و هدف کانال">
              <OceanTextarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="کاربرد کانال و قوانین گفتگو..."
              />
            </OceanField>
            {convType === 'channel' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <OceanField label="سطح دسترسی">
                  <CustomSelect
                    value={accessType}
                    onChange={(v) => setAccessType(v as ChatChannelAccessType)}
                    options={[
                      { value: 'workspace_public', label: 'عمومی در فضای کاری' },
                      { value: 'private_membership', label: 'خصوصی (عضویت دعوتی)' },
                      { value: 'restricted', label: 'محدود' },
                    ]}
                  />
                </OceanField>
                <OceanField label="سیاست ارسال پیام">
                  <CustomSelect
                    value={postingPolicy}
                    onChange={(v) => setPostingPolicy(v as ChatPostingPolicy)}
                    options={[
                      { value: 'all_members', label: 'همه اعضای فعال' },
                      { value: 'admins_only', label: 'فقط مدیران کانال' },
                      { value: 'read_only', label: 'فقط خواندنی' },
                    ]}
                  />
                </OceanField>
              </div>
            )}

            <OceanField label="اعضای اولیه">
              <div className="space-y-2 pt-1">
                {CO_DEMO_VIEWERS.map((v) => (
                  <Checkbox
                    key={v.userId}
                    checked={selectedMembers.includes(v.userId)}
                    onChange={(checked) =>
                      setSelectedMembers((prev) =>
                        checked ? Array.from(new Set([...prev, v.userId])) : prev.filter((id) => id !== v.userId)
                      )
                    }
                    label={`${v.name} (${v.roleLabel})`}
                  />
                ))}
              </div>
            </OceanField>

            <Button type="submit" variant="primary" className="w-full">
              <Plus className="w-4 h-4 ml-1.5" />
              ایجاد و ورود به گفتگو
            </Button>
          </form>
        </OceanPanel>

        <OceanPanel className="lg:col-span-7 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            فهرست کانال‌ها و گروه‌های مجاز ({toPersianDigits(nonDirectConvs.length)})
          </h2>
          <div className="space-y-3">
            {nonDirectConvs.map((conv) => {
              const cfg = co.wsChannelConfigs.find((x) => x.conversationId === conv.id);
              const activeCount = co.wsChatMembers.filter(
                (m) => m.conversationId === conv.id && m.membershipStatus === 'active'
              ).length;
              return (
                <div
                  key={conv.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {conv.name}
                      </span>
                      <OceanStatusBadge
                        tone={cfg?.accessType === 'private_membership' ? 'warning' : 'info'}
                        label={
                          cfg
                            ? CHAT_ACCESS_TYPE_LABELS[cfg.accessType]
                            : CHAT_CONVERSATION_TYPE_LABELS[conv.conversationType]
                        }
                      />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {conv.description || 'بدون توضیح'} · {toPersianDigits(activeCount)} عضو فعال
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {cfg && co.actorIsManager && (
                      <div className="w-44">
                        <CustomSelect
                          value={cfg.postingPolicy}
                          onChange={(val) =>
                            co.updateChannelPolicy(conv.id, { postingPolicy: val as ChatPostingPolicy })
                          }
                          options={[
                            { value: 'all_members', label: 'ارسال: همه اعضا' },
                            { value: 'admins_only', label: 'ارسال: فقط مدیران' },
                            { value: 'read_only', label: 'ارسال: فقط خواندنی' },
                          ]}
                        />
                      </div>
                    )}
                    <Button size="sm" variant="secondary" onClick={() => navigate(`/chat?conv=${conv.id}`)}>
                      ورود به گفتگو
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>
      </div>
    </div>
  );
};

/* ==================== 3. AUTHORIZED SEARCH, SAVED & PINNED (/chat/search) ==================== */

export const ChatSearchSavedPage: React.FC = () => {
  const co = useChatOps();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [convFilter, setConvFilter] = useState('all');
  const [onlyPinned, setOnlyPinned] = useState(false);
  const [onlyMentions, setOnlyMentions] = useState(false);

  const results = useMemo(
    () =>
      co.searchAuthorizedMessages({
        query,
        conversationFilter: convFilter,
        onlyPinned,
        onlyMentionsToMe: onlyMentions,
      }),
    [co, query, convFilter, onlyPinned, onlyMentions]
  );

  return (
    <div className="space-y-5">
      <ChatOpsHeader
        domain="chat"
        title="جستجوی مجاز، پیام‌های ذخیره‌شده و پین‌شده"
        subtitle="جستجو صرفاً در گفتگوهایی که کاربر فعلی به آن‌ها دسترسی دارد انجام می‌شود؛ گفتگوهای مستقیم و کانال‌های خصوصی غیرمجاز هرگز افشا نمی‌شوند."
      />

      <OceanPanel className="p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5">
            <OceanInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو در متن پیام‌ها یا نام فرستنده..."
              aria-label="جستجوی پیام‌های مجاز"
            />
          </div>
          <div className="md:col-span-3">
            <CustomSelect
              value={convFilter}
              onChange={setConvFilter}
              options={[
                { value: 'all', label: 'همه گفتگوهای مجاز' },
                ...co.authorizedConversations.map((c) => ({ value: c.id, label: c.name || c.id })),
              ]}
            />
          </div>
          <div className="md:col-span-4 flex flex-wrap items-center gap-4">
            <Checkbox checked={onlyPinned} onChange={setOnlyPinned} label="فقط پین‌شده‌ها" />
            <Checkbox checked={onlyMentions} onChange={setOnlyMentions} label="اشاره به من (@)" />
          </div>
        </div>
      </OceanPanel>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <OceanPanel className="lg:col-span-8 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Search className="w-4 h-4 text-blue-600" />
              نتایج جستجوی مجاز ({toPersianDigits(results.length)})
            </h2>
          </div>
          <div className="space-y-2.5" data-testid="chat-search-results">
            {results.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">
                هیچ پیامی مطابق فیلتر در گفتگوهای مجاز شما یافت نشد.
              </p>
            ) : (
              results.map((m) => {
                const conv = co.authorizedConversations.find((c) => c.id === m.conversationId);
                return (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {m.senderName} · {conv?.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate(`/chat?conv=${m.conversationId}`)}
                        className="text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        مشاهده در گفتگو
                      </button>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-200">{m.content}</p>
                  </div>
                );
              })
            )}
          </div>
        </OceanPanel>

        <OceanPanel className="lg:col-span-4 p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-blue-600" />
            پیام‌های ذخیره‌شده شخصی ({toPersianDigits(co.viewerSavedMessages.length)})
          </h2>
          {co.viewerSavedMessages.length === 0 ? (
            <p className="text-xs text-slate-500">هنوز پیامی را برای خودتان ذخیره نکرده‌اید.</p>
          ) : (
            <div className="space-y-2">
              {co.viewerSavedMessages.map((sav) => {
                const msg = co.authorizedMessages.find((m) => m.id === sav.messageId);
                return (
                  <div
                    key={sav.id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1"
                  >
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {msg?.senderName || 'پیام ذخیره‌شده'}
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 line-clamp-2">
                      {msg?.content || sav.messageId}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate(`/chat?conv=${sav.conversationId}`)}
                      className="text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      باز کردن گفتگو
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </OceanPanel>
      </div>
    </div>
  );
};

/* ==================== 4. CHAT REPORTS, MODERATION & GOVERNANCE (/chat/admin) ==================== */

export const ChatReportsAdminPage: React.FC = () => {
  const co = useChatOps();

  return (
    <div className="space-y-5">
      <ChatOpsHeader
        domain="chat"
        title="گزارش‌های گفتگو، تعدیل و سیاست‌های نگهداری"
        subtitle="آمار تجمیعی صرفاً بر پایه کانال‌ها و گروه‌های مجاز محاسبه می‌شود و هرگز محتوای گفتگوهای مستقیم خصوصی (DM) را افشا نمی‌کند."
        actions={
          <Button variant="secondary" size="sm" onClick={co.exportAuthorizedChatJson}>
            <Download className="w-4 h-4 ml-1.5" />
            خروجی JSON مجاز
          </Button>
        }
      />

      {/* Grounded KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'کانال‌های فعال مجاز', value: co.chatReport.activeChannelsCount },
          { label: 'گروه‌های فعال مجاز', value: co.chatReport.activeGroupsCount },
          { label: 'پیام‌های کانال/گروه (بدون DM)', value: co.chatReport.publicAndAuthorizedChannelMessagesCount },
          { label: 'پیوندهای دارایی و رکوردها', value: co.chatReport.sharedAssetsCount + co.chatReport.sharedBusinessLinksCount },
        ].map((kpi) => (
          <OceanPanel key={kpi.label} className="p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {toPersianDigits(kpi.value)}
            </div>
          </OceanPanel>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Channel Activity Breakdown */}
        <OceanPanel className="lg:col-span-7 p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            فعالیت کانال‌ها و گروه‌های مجاز (گفتگوهای مستقیم خصوصی حذف شده‌اند)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2 font-medium">نام کانال / گروه</th>
                  <th className="py-2 font-medium">سطح دسترسی</th>
                  <th className="py-2 font-medium">اعضای فعال</th>
                  <th className="py-2 font-medium">تعداد پیام</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {co.chatReport.byChannel.map((row) => (
                  <tr key={row.conversationId}>
                    <td className="py-2.5 font-medium text-slate-900 dark:text-white">{row.name}</td>
                    <td className="py-2.5 text-slate-600 dark:text-slate-300">{row.accessType}</td>
                    <td className="py-2.5 tabular-nums">{toPersianDigits(row.activeMembers)}</td>
                    <td className="py-2.5 tabular-nums font-semibold">{toPersianDigits(row.messagesCount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </OceanPanel>

        {/* Governance, Edit Policy & Moderation Queue */}
        <OceanPanel className="lg:col-span-5 p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-600" />
            سیاست ویرایش و صف تعدیل ({toPersianDigits(co.wsModerationReports.length)})
          </h2>
          <OceanField label="سیاست مجاز ویرایش پیام‌ها">
            <CustomSelect
              value={co.settings.allowMessageEditPolicy}
              onChange={(val) =>
                co.updateSettings({ allowMessageEditPolicy: val as 'owner_only' | 'owner_and_moderator' })
              }
              options={[
                { value: 'owner_only', label: 'فقط نویسنده اصلی پیام' },
                { value: 'owner_and_moderator', label: 'نویسنده + مدیر گفتگو (با ثبت سابقه)' },
              ]}
            />
          </OceanField>

          <div className="space-y-2">
            {co.wsModerationReports.length === 0 ? (
              <p className="text-xs text-slate-500">هیچ گزارش تعدیل بازی ثبت نشده است.</p>
            ) : (
              co.wsModerationReports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      گزارش‌دهنده: {rep.reportedByName}
                    </span>
                    <OceanStatusBadge
                      tone={rep.status === 'open' ? 'warning' : 'success'}
                      label={rep.status === 'open' ? 'باز' : rep.status === 'resolved' ? 'رسیدگی‌شده' : 'ردشده'}
                    />
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{rep.reason}</p>
                  {rep.status === 'open' && co.actorIsManager && (
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => co.resolveModerationReport(rep.id, 'resolved', 'بررسی و اقدام شد')}
                      >
                        تأیید و بستن
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => co.resolveModerationReport(rep.id, 'dismissed', 'موردی احراز نشد')}
                      >
                        رد گزارش
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </OceanPanel>
      </div>

      {/* Chat Audit Log */}
      <OceanPanel className="p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          رویدادهای ممیزی گفتگو ({toPersianDigits(co.wsChatAuditEvents.length)})
        </h2>
        <div className="space-y-1.5 max-h-56 overflow-y-auto">
          {co.wsChatAuditEvents.map((ev) => (
            <div
              key={ev.id}
              className="flex flex-wrap items-center justify-between gap-2 text-xs py-2 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
            >
              <span className="text-slate-800 dark:text-slate-200">
                <strong className="font-semibold">{ev.actorName}:</strong> {ev.summary}
              </span>
              <span className="text-slate-400 tabular-nums">{ev.occurredAt.slice(0, 16).replace('T', ' ')}</span>
            </div>
          ))}
        </div>
      </OceanPanel>
    </div>
  );
};
