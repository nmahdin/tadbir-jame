import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Clock,
  Download,
  FileUp,
  Mail,
  MessageCircle,
  Paperclip,
  PhoneCall,
  PhoneOff,
  Plus,
  Send,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { toPersianDigits } from '../../../../core/logic/platformRules';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
} from '../../../../shared/ocean-ui/OceanPrimitives';
import { renderTemplateText } from '../extendedEngine';
import type { CRMAttachmentEntityType, CRMMessengerChannel } from '../types';
import type { UseCrmV2Return } from '../useCrmV2';

/* ==================== 1. Scheduled Reminders Panel ==================== */

export const CrmRemindersPanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm, ext } = v2;
  const [title, setTitle] = useState('');
  const [entityType, setEntityType] = useState<'contact' | 'lead' | 'opportunity' | 'contract' | 'service_case'>('contact');
  const [entityId, setEntityId] = useState(crm.wsActiveContacts[0]?.id ?? 'general');
  const [dueAt, setDueAt] = useState('2026-12-01 10:30');
  const [channel, setChannel] = useState<'in_app' | 'email_sim' | 'sms_sim'>('in_app');

  const entityOptions = useMemo(() => {
    if (entityType === 'contact') {
      return crm.wsActiveContacts.map((c) => ({ value: c.id, label: c.displayName }));
    }
    if (entityType === 'lead') {
      return crm.wsLeads.map((l) => ({ value: l.id, label: l.title }));
    }
    if (entityType === 'opportunity') {
      return crm.wsOpportunities.map((o) => ({ value: o.id, label: o.title }));
    }
    if (entityType === 'contract') {
      return ext.contracts.map((c) => ({ value: c.id, label: `${c.contractNumber} · ${c.title}` }));
    }
    return v2.serviceCases.map((s) => ({ value: s.id, label: `${s.caseNumber} · ${s.subject}` }));
  }, [entityType, crm.wsActiveContacts, crm.wsLeads, crm.wsOpportunities, ext.contracts, v2.serviceCases]);

  const channelLabel: Record<'in_app' | 'email_sim' | 'sms_sim', string> = {
    in_app: 'اعلان درون‌برنامه‌ای',
    email_sim: 'ایمیل (شبیه‌سازی)',
    sms_sim: 'پیامک (شبیه‌سازی)',
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <OceanPanel className="xl:col-span-5 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
            <Bell className="w-4 h-4 text-[#2563EB]" />
            <span>ثبت یادآور زمان‌بندی‌شده</span>
          </h3>
          <OceanStatusBadge tone="info" label={`${toPersianDigits(ext.pendingRemindersCount)} در انتظار`} />
        </div>
        <OceanField label="عنوان یادآور" required>
          <OceanInput
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="مثلاً پیگیری امضای قرارداد یا تماس تمدید..."
          />
        </OceanField>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <OceanField label="موجودیت مرتبط">
            <OceanSelect
              value={entityType}
              onValueChange={(val) => {
                const nextType = val as typeof entityType;
                setEntityType(nextType);
                setEntityId('');
              }}
              options={[
                { value: 'contact', label: 'مخاطب' },
                { value: 'lead', label: 'سرنخ' },
                { value: 'opportunity', label: 'فرصت فروش' },
                { value: 'contract', label: 'قرارداد' },
                { value: 'service_case', label: 'پرونده خدمات' },
              ]}
            />
          </OceanField>
          <OceanField label="رکورد هدف">
            <OceanSelect
              value={entityId || entityOptions[0]?.value || 'general'}
              onValueChange={setEntityId}
              options={entityOptions.length > 0 ? entityOptions : [{ value: 'general', label: 'عمومی' }]}
            />
          </OceanField>
          <OceanField label="زمان یادآوری (تاریخ و ساعت)">
            <OceanInput value={dueAt} onChange={(e) => setDueAt(e.target.value)} dir="ltr" />
          </OceanField>
          <OceanField label="کانال ارسال یادآور">
            <OceanSelect
              value={channel}
              onValueChange={(v) => setChannel(v as typeof channel)}
              options={[
                { value: 'in_app', label: 'اعلان درون‌برنامه‌ای' },
                { value: 'email_sim', label: 'ایمیل (شبیه‌سازی)' },
                { value: 'sms_sim', label: 'پیامک (شبیه‌سازی)' },
              ]}
            />
          </OceanField>
        </div>
        <OceanButton
          size="sm"
          variant="primary"
          disabled={!title.trim()}
          onClick={() => {
            const res = ext.createReminder({
              title,
              entityType,
              entityId: entityId || entityOptions[0]?.value || 'general',
              dueAt,
              channel,
            });
            if (res.ok) setTitle('');
          }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>ثبت یادآور</span>
        </OceanButton>
      </OceanPanel>

      <OceanPanel className="xl:col-span-7 p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">فهرست یادآورهای زمان‌بندی‌شده</h3>
          <span className="text-[11px] text-[var(--ocean-ink-muted)]">
            مجموع: {toPersianDigits(ext.reminders.length)}
          </span>
        </div>
        {ext.reminders.length === 0 ? (
          <p className="text-[12px] text-[var(--ocean-ink-muted)] py-6 text-center">یادآوری ثبت نشده است.</p>
        ) : (
          <div className="space-y-2 max-h-[380px] overflow-y-auto pe-1">
            {ext.reminders.map((rem) => (
              <div
                key={rem.id}
                className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 flex flex-wrap items-center justify-between gap-2 text-[12px]"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[var(--ocean-ink)]">{rem.title}</span>
                    <OceanStatusBadge
                      tone={rem.status === 'completed' ? 'success' : rem.status === 'snoozed' ? 'warning' : 'info'}
                      label={rem.status === 'completed' ? 'انجام‌شده' : rem.status === 'snoozed' ? 'تعویق‌خورده' : 'در انتظار'}
                    />
                  </div>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                    موعد: {toPersianDigits(rem.dueAt)} · کانال: {channelLabel[rem.channel]} · مسئول: {rem.assignedUserName}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {rem.status !== 'completed' && (
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      onClick={() => ext.updateReminderStatus(rem.id, 'completed')}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>انجام شد</span>
                    </OceanButton>
                  )}
                  {rem.status === 'pending' && (
                    <OceanButton
                      size="sm"
                      variant="ghost"
                      onClick={() => ext.updateReminderStatus(rem.id, 'snoozed')}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>تعویق</span>
                    </OceanButton>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </OceanPanel>
    </div>
  );
};

/* ==================== 2. Omnichannel Messenger & Softphone Call Center ==================== */

const CHANNEL_LABELS: Record<CRMMessengerChannel, string> = {
  whatsapp: 'واتساپ',
  telegram: 'تلگرام',
  webchat: 'گفتگوی آنلاین وب‌سایت',
};

export const CrmOmnichannelSoftphonePanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm, ext } = v2;
  const contacts = crm.wsActiveContacts;

  // Softphone state
  const [callContactId, setCallContactId] = useState(contacts[0]?.id ?? '');
  const [callPhone, setCallPhone] = useState(contacts[0]?.phoneNumbers[0]?.value ?? '09120000000');
  const [callDirection, setCallDirection] = useState<'outbound' | 'inbound'>('outbound');
  const [callActive, setCallActive] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [callDisposition, setCallDisposition] = useState('پاسخگو — نیاز به ارسال پیش‌فاکتور');
  const [callNotes, setCallNotes] = useState('');

  useEffect(() => {
    if (!callActive) return;
    const id = window.setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [callActive]);

  const formattedTimer = useMemo(() => {
    const mins = Math.floor(callSeconds / 60);
    const secs = callSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [callSeconds]);

  // Messenger Threads state
  const [selectedThreadId, setSelectedThreadId] = useState(ext.messengerThreads[0]?.id ?? '');
  const [replyText, setReplyText] = useState('');
  const [newChannel, setNewChannel] = useState<CRMMessengerChannel>('whatsapp');
  const [newContactId, setNewContactId] = useState(contacts[0]?.id ?? '');
  const [newHandle, setNewHandle] = useState(contacts[0]?.phoneNumbers[0]?.value ?? '');
  const [newFirstMsg, setNewFirstMsg] = useState('');

  const activeThread = useMemo(
    () => ext.messengerThreads.find((t) => t.id === selectedThreadId) ?? ext.messengerThreads[0] ?? null,
    [ext.messengerThreads, selectedThreadId]
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      {/* Softphone Console */}
      <OceanPanel className="xl:col-span-5 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
            <PhoneCall className="w-4 h-4 text-[#2563EB]" />
            <span>کنسول مرکز تماس (Softphone)</span>
          </h3>
          <OceanStatusBadge
            tone={callActive ? 'success' : 'neutral'}
            label={callActive ? `در حال مکالمه · ${toPersianDigits(formattedTimer)}` : 'آماده برقراری تماس (شبیه‌سازی)'}
          />
        </div>

        <div className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">زمان‌سنج زنده تماس</p>
            <p className="text-[22px] font-bold tabular-nums text-[var(--ocean-ink)]" dir="ltr">
              {formattedTimer}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!callActive ? (
              <OceanButton
                size="sm"
                variant="primary"
                onClick={() => {
                  setCallSeconds(0);
                  setCallActive(true);
                }}
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>شروع تماس</span>
              </OceanButton>
            ) : (
              <OceanButton
                size="sm"
                variant="danger"
                onClick={() => setCallActive(false)}
              >
                <PhoneOff className="w-3.5 h-3.5" />
                <span>پایان مکالمه</span>
              </OceanButton>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <OceanField label="مخاطب">
            <OceanSelect
              value={callContactId}
              onValueChange={(id) => {
                setCallContactId(id);
                const found = contacts.find((c) => c.id === id);
                if (found?.phoneNumbers[0]?.value) setCallPhone(found.phoneNumbers[0].value);
              }}
              options={[
                { value: '', label: 'تماس بدون مخاطب ثبت‌شده' },
                ...contacts.map((c) => ({ value: c.id, label: c.displayName })),
              ]}
            />
          </OceanField>
          <OceanField label="شماره تماس">
            <OceanInput value={callPhone} onChange={(e) => setCallPhone(e.target.value)} dir="ltr" />
          </OceanField>
          <OceanField label="جهت تماس">
            <OceanSelect
              value={callDirection}
              onValueChange={(v) => setCallDirection(v as 'outbound' | 'inbound')}
              options={[
                { value: 'outbound', label: 'تماس خروجی' },
                { value: 'inbound', label: 'تماس ورودی' },
              ]}
            />
          </OceanField>
          <OceanField label="نتیجه تماس (Disposition)">
            <OceanSelect
              value={callDisposition}
              onValueChange={setCallDisposition}
              options={[
                { value: 'پاسخگو — نیاز به ارسال پیش‌فاکتور', label: 'پاسخگو — ارسال پیش‌فاکتور' },
                { value: 'پاسخگو — جلسه فنی هماهنگ شد', label: 'پاسخگو — هماهنگی جلسه' },
                { value: 'بی‌پاسخ / اشغال', label: 'بی‌پاسخ / اشغال' },
                { value: 'پشتیبانی — راهنمایی انجام شد', label: 'پشتیبانی — حل مسئله' },
              ]}
            />
          </OceanField>
        </div>

        <OceanField label="خلاصه مکالمه و اقدام بعدی">
          <OceanTextarea
            rows={2}
            value={callNotes}
            onChange={(e) => setCallNotes(e.target.value)}
            placeholder="نکات کلیدی مکالمه برای ثبت خودکار در فعالیت‌ها و تاریخچه مخاطب..."
          />
        </OceanField>

        <OceanButton
          size="sm"
          variant="secondary"
          disabled={!callPhone.trim()}
          onClick={() => {
            setCallActive(false);
            const res = ext.logCallCenterSession({
              contactId: callContactId || null,
              phoneNumber: callPhone.trim(),
              direction: callDirection,
              durationSeconds: Math.max(15, callSeconds),
              disposition: callDisposition,
              notes: callNotes,
            });
            if (res.ok) {
              setCallNotes('');
              setCallSeconds(0);
            }
          }}
        >
          <Check className="w-3.5 h-3.5" />
          <span>ثبت تماس در تاریخچه و فعالیت‌های CRM</span>
        </OceanButton>
      </OceanPanel>

      {/* Omnichannel Messengers Inbox */}
      <OceanPanel className="xl:col-span-7 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
            <MessageCircle className="w-4 h-4 text-[#2563EB]" />
            <span>صندوق پیام‌رسان‌های یکپارچه (واتساپ / تلگرام / وب‌چت)</span>
          </h3>
          <OceanStatusBadge tone="info" label="کانال داخلی شبیه‌سازی‌شده" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Threads List */}
          <div className="lg:col-span-5 space-y-2">
            {ext.messengerThreads.map((th) => {
              const selected = activeThread?.id === th.id;
              return (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => setSelectedThreadId(th.id)}
                  className={`w-full text-right rounded-xl border p-2.5 transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#2563EB] bg-[#2563EB]/8'
                      : 'border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] hover:border-[#2563EB]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[12px]">
                    <span className="font-bold text-[var(--ocean-ink)] truncate">{th.contactName}</span>
                    <OceanStatusBadge tone="neutral" label={CHANNEL_LABELS[th.channel]} />
                  </div>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-1 truncate">
                    {th.messages[th.messages.length - 1]?.body ?? th.handleOrPhone}
                  </p>
                </button>
              );
            })}

            <div className="pt-2 border-t border-[var(--ocean-border-subtle)] space-y-2">
              <p className="text-[11.5px] font-semibold text-[var(--ocean-ink)]">شروع گفتگوی جدید</p>
              <div className="grid grid-cols-2 gap-1.5">
                <OceanSelect
                  size="sm"
                  value={newChannel}
                  onValueChange={(v) => setNewChannel(v as CRMMessengerChannel)}
                  options={[
                    { value: 'whatsapp', label: 'واتساپ' },
                    { value: 'telegram', label: 'تلگرام' },
                    { value: 'webchat', label: 'وب‌چت' },
                  ]}
                />
                <OceanSelect
                  size="sm"
                  value={newContactId}
                  onValueChange={(id) => {
                    setNewContactId(id);
                    const c = contacts.find((x) => x.id === id);
                    if (c) setNewHandle(c.phoneNumbers[0]?.value ?? c.emailAddresses[0]?.value ?? '');
                  }}
                  options={contacts.map((c) => ({ value: c.id, label: c.displayName }))}
                />
              </div>
              <OceanInput
                controlSize="sm"
                value={newHandle}
                onChange={(e) => setNewHandle(e.target.value)}
                placeholder="شماره یا شناسه کاربری..."
                dir="ltr"
              />
              <OceanInput
                controlSize="sm"
                value={newFirstMsg}
                onChange={(e) => setNewFirstMsg(e.target.value)}
                placeholder="متن پیام آغازین..."
              />
              <OceanButton
                size="sm"
                variant="secondary"
                disabled={!newFirstMsg.trim()}
                onClick={() => {
                  const ct = contacts.find((c) => c.id === newContactId);
                  const res = ext.createMessengerThread({
                    contactId: ct?.id ?? null,
                    contactName: ct?.displayName ?? 'مخاطب جدید',
                    channel: newChannel,
                    handleOrPhone: newHandle,
                    firstMessage: newFirstMsg,
                  });
                  if (res.ok && res.id) {
                    setSelectedThreadId(res.id);
                    setNewFirstMsg('');
                  }
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>ایجاد رشته گفتگو</span>
              </OceanButton>
            </div>
          </div>

          {/* Active Thread Conversation */}
          <div className="lg:col-span-7 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 flex flex-col justify-between gap-3">
            {activeThread ? (
              <>
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--ocean-border-subtle)]">
                  <div>
                    <p className="text-[13px] font-bold text-[var(--ocean-ink)]">{activeThread.contactName}</p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)]" dir="ltr">
                      {CHANNEL_LABELS[activeThread.channel]} · {activeThread.handleOrPhone}
                    </p>
                  </div>
                  <OceanStatusBadge
                    tone={activeThread.status === 'resolved' ? 'success' : 'warning'}
                    label={activeThread.status === 'resolved' ? 'حل‌شده' : activeThread.status === 'waiting_customer' ? 'در انتظار مشتری' : 'باز'}
                  />
                </div>

                <div className="space-y-2 max-h-[220px] overflow-y-auto pe-1">
                  {activeThread.messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`rounded-xl p-2.5 text-[12px] ${
                        msg.sender === 'agent'
                          ? 'bg-[#2563EB]/10 border border-[#2563EB]/25 ms-6'
                          : 'bg-[var(--tadbir-surface)] border border-[var(--ocean-border-subtle)] me-6'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--ocean-ink-muted)] mb-1">
                        <span className="font-semibold text-[var(--ocean-ink)]">{msg.senderName}</span>
                        <span dir="ltr">{msg.sentAt}</span>
                      </div>
                      <p className="text-[var(--ocean-ink)] leading-relaxed">{msg.body}</p>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[var(--ocean-border-subtle)]">
                  <OceanInput
                    controlSize="sm"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="پاسخ به مشتری در پیام‌رسان..."
                  />
                  <OceanButton
                    size="sm"
                    variant="primary"
                    disabled={!replyText.trim()}
                    onClick={() => {
                      const res = ext.replyMessengerThread(activeThread.id, replyText);
                      if (res.ok) setReplyText('');
                    }}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>ارسال</span>
                  </OceanButton>
                </div>
              </>
            ) : (
              <p className="text-[12px] text-[var(--ocean-ink-muted)] text-center py-8">
                گفتگویی برای نمایش وجود ندارد.
              </p>
            )}
          </div>
        </div>
      </OceanPanel>
    </div>
  );
};

/* ==================== 3. Templated Email & SMS Composer ==================== */

export const CrmTemplatedMessageComposer: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm, ext } = v2;
  const contacts = crm.wsActiveContacts;
  const [contactId, setContactId] = useState(contacts[0]?.id ?? '');
  const [channel, setChannel] = useState<'email' | 'sms'>('email');
  const [templateId, setTemplateId] = useState('');
  const [subject, setSubject] = useState('پیگیری پیشنهاد همکاری');
  const [body, setBody] = useState(
    'سلام {{contactName}} عزیز، امیدواریم در {{companyName}} روز خوبی داشته باشید. کارشناس شما: {{ownerName}}'
  );

  const selectedContact = useMemo(
    () => contacts.find((c) => c.id === contactId) ?? null,
    [contacts, contactId]
  );

  const selectedProfile = useMemo(
    () => (selectedContact ? v2.contactProfiles.find((p) => p.contactId === selectedContact.id) : undefined),
    [v2.contactProfiles, selectedContact]
  );

  const optOutBlocked =
    (channel === 'email' && Boolean(selectedProfile?.contactPreferences.doNotEmail)) ||
    (channel === 'sms' && Boolean(selectedProfile?.contactPreferences.doNotCall));

  const renderedPreview = useMemo(() => {
    const co = selectedContact ? crm.wsCompanies.find((c) => c.id === selectedContact.companyId) : null;
    return renderTemplateText(body, {
      contactName: selectedContact?.displayName ?? 'مخاطب',
      companyName: co?.name ?? 'مشتری گرامی',
      ownerName: selectedContact?.ownerName ?? v2.user.fullName,
    });
  }, [body, selectedContact, crm.wsCompanies, v2.user.fullName]);

  const matchingTemplates = useMemo(
    () => ext.messageTemplates.filter((t) => t.active && (t.category === channel || t.category === 'service_reply')),
    [ext.messageTemplates, channel]
  );

  return (
    <OceanPanel className="p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
          {channel === 'email' ? <Mail className="w-4 h-4 text-[#2563EB]" /> : <Smartphone className="w-4 h-4 text-[#2563EB]" />}
          <span>ارسال ایمیل و پیامک قالبی به مخاطب</span>
        </h3>
        <OceanStatusBadge
          tone={optOutBlocked ? 'danger' : 'info'}
          label={optOutBlocked ? 'مسدود طبق ترجیح عدم تماس (Opt-out)' : 'ثبت در صف ارسال شبیه‌سازی و تاریخچه'}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <OceanField label="مخاطب دریافت‌کننده">
          <OceanSelect
            value={contactId}
            onValueChange={setContactId}
            options={contacts.map((c) => ({ value: c.id, label: c.displayName }))}
          />
        </OceanField>
        <OceanField label="کانال ارسال">
          <OceanSelect
            value={channel}
            onValueChange={(v) => setChannel(v as 'email' | 'sms')}
            options={[
              { value: 'email', label: 'ایمیل مستقیم' },
              { value: 'sms', label: 'پیامک مستقیم' },
            ]}
          />
        </OceanField>
        <OceanField label="بارگذاری از قالب آماده">
          <OceanSelect
            value={templateId}
            onValueChange={(tid) => {
              setTemplateId(tid);
              const tpl = ext.messageTemplates.find((t) => t.id === tid);
              if (tpl) {
                setSubject(tpl.subject);
                setBody(tpl.body);
              }
            }}
            options={[
              { value: '', label: 'انتخاب قالب...' },
              ...matchingTemplates.map((t) => ({ value: t.id, label: t.name })),
            ]}
          />
        </OceanField>
      </div>

      {channel === 'email' && (
        <OceanField label="موضوع ایمیل">
          <OceanInput value={subject} onChange={(e) => setSubject(e.target.value)} />
        </OceanField>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <OceanField label="متن پیام (متغیرهای مجاز: {{contactName}}, {{companyName}}, {{ownerName}})">
          <OceanTextarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} />
        </OceanField>
        <div className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 space-y-1.5">
          <p className="text-[11.5px] font-semibold text-[var(--ocean-ink-muted)]">پیش‌نمایش نهایی جایگذاری متغیرها</p>
          <p className="text-[12.5px] text-[var(--ocean-ink)] leading-relaxed">{renderedPreview}</p>
        </div>
      </div>

      <OceanButton
        size="sm"
        variant="primary"
        disabled={!contactId || !body.trim() || optOutBlocked}
        onClick={() => {
          ext.sendTemplatedDirectMessage({
            contactId,
            channel,
            subject,
            body,
          });
        }}
      >
        <Send className="w-3.5 h-3.5" />
        <span>{channel === 'email' ? 'ارسال و ثبت ایمیل در صف' : 'ارسال و ثبت پیامک در صف'}</span>
      </OceanButton>
    </OceanPanel>
  );
};

/* ==================== 4. Entity File Attachments Panel ==================== */

export const CrmAttachmentsPanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm, ext } = v2;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [entityType, setEntityType] = useState<CRMAttachmentEntityType>('contact');
  const [entityId, setEntityId] = useState(crm.wsActiveContacts[0]?.id ?? 'general');
  const [note, setNote] = useState('');
  const [pendingFile, setPendingFile] = useState<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    dataUrl: string | null;
  } | null>(null);

  const entityChoices = useMemo(() => {
    if (entityType === 'contact') return crm.wsActiveContacts.map((c) => ({ value: c.id, label: c.displayName }));
    if (entityType === 'company') return crm.wsCompanies.map((c) => ({ value: c.id, label: c.name }));
    if (entityType === 'lead') return crm.wsLeads.map((l) => ({ value: l.id, label: l.title }));
    if (entityType === 'opportunity') return crm.wsOpportunities.map((o) => ({ value: o.id, label: o.title }));
    if (entityType === 'proposal') return v2.proposals.map((p) => ({ value: p.id, label: p.proposalNumber }));
    if (entityType === 'contract') return ext.contracts.map((c) => ({ value: c.id, label: `${c.contractNumber} · ${c.title}` }));
    if (entityType === 'service_case') return v2.serviceCases.map((s) => ({ value: s.id, label: `${s.caseNumber} · ${s.subject}` }));
    return crm.wsNotes.map((n) => ({ value: n.id, label: n.content.slice(0, 40) }));
  }, [entityType, crm.wsActiveContacts, crm.wsCompanies, crm.wsLeads, crm.wsOpportunities, v2.proposals, ext.contracts, v2.serviceCases, crm.wsNotes]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const baseMeta = {
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      dataUrl: null as string | null,
    };
    // Read inline dataUrl safely up to 250KB for browser storage friendliness
    if (file.size <= 250 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        setPendingFile({
          ...baseMeta,
          dataUrl: typeof reader.result === 'string' ? reader.result : null,
        });
      };
      reader.readAsDataURL(file);
    } else {
      setPendingFile(baseMeta);
    }
  };

  return (
    <OceanPanel className="p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
          <Paperclip className="w-4 h-4 text-[#2563EB]" />
          <span>پیوست فایل‌ها به یادداشت‌ها و پرونده‌های CRM</span>
        </h3>
        <span className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
          {toPersianDigits(ext.attachments.length)} فایل پیوست‌شده
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <OceanField label="نوع موجودیت">
          <OceanSelect
            value={entityType}
            onValueChange={(v) => {
              setEntityType(v as CRMAttachmentEntityType);
              setEntityId('');
            }}
            options={[
              { value: 'contact', label: 'مخاطب' },
              { value: 'company', label: 'شرکت' },
              { value: 'lead', label: 'سرنخ' },
              { value: 'opportunity', label: 'فرصت فروش' },
              { value: 'proposal', label: 'پیشنهاد فروش' },
              { value: 'contract', label: 'قرارداد' },
              { value: 'service_case', label: 'پرونده خدمات' },
              { value: 'note', label: 'یادداشت' },
            ]}
          />
        </OceanField>
        <OceanField label="رکورد هدف">
          <OceanSelect
            value={entityId || entityChoices[0]?.value || 'general'}
            onValueChange={setEntityId}
            options={entityChoices.length > 0 ? entityChoices : [{ value: 'general', label: 'عمومی' }]}
          />
        </OceanField>
        <OceanField label="توضیح پیوست">
          <OceanInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثلاً نسخه امضاشده PDF..." />
        </OceanField>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleFilePick}
          aria-label="انتخاب فایل برای پیوست CRM"
        />
        <OceanButton
          size="sm"
          variant="secondary"
          onClick={() => fileInputRef.current?.click()}
        >
          <FileUp className="w-3.5 h-3.5" />
          <span>{pendingFile ? `فایل انتخاب‌شده: ${pendingFile.fileName}` : 'انتخاب فایل از سیستم'}</span>
        </OceanButton>
        <OceanButton
          size="sm"
          variant="primary"
          disabled={!pendingFile}
          onClick={() => {
            if (!pendingFile) return;
            const res = ext.addAttachment({
              entityType,
              entityId: entityId || entityChoices[0]?.value || 'general',
              fileName: pendingFile.fileName,
              mimeType: pendingFile.mimeType,
              sizeBytes: pendingFile.sizeBytes,
              dataUrl: pendingFile.dataUrl,
              note,
            });
            if (res.ok) {
              setPendingFile(null);
              setNote('');
              if (fileInputRef.current) fileInputRef.current.value = '';
            }
          }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>ثبت پیوست در CRM</span>
        </OceanButton>
      </div>

      {ext.attachments.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[var(--ocean-border-subtle)]">
          {ext.attachments.map((att) => (
            <div
              key={att.id}
              className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]"
            >
              <div className="space-y-0.5">
                <p className="font-bold text-[var(--ocean-ink)]">{att.fileName}</p>
                <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                  حجم: {toPersianDigits(Math.max(1, Math.round(att.sizeBytes / 1024)))} کیلوبایت · ثبت توسط: {att.uploadedByName} · {att.uploadedAt}
                  {att.note ? ` · ${att.note}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {att.dataUrl && (
                  <a
                    href={att.dataUrl}
                    download={att.fileName}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium bg-[var(--tadbir-surface)] border border-[var(--ocean-border-subtle)] text-[var(--ocean-ink)] hover:border-[#2563EB]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>دانلود</span>
                  </a>
                )}
                <OceanButton
                  size="sm"
                  variant="ghost"
                  onClick={() => ext.deleteAttachment(att.id)}
                  aria-label="حذف پیوست"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                </OceanButton>
              </div>
            </div>
          ))}
        </div>
      )}
    </OceanPanel>
  );
};
