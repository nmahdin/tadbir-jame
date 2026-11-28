/* ==================== Registrations 2.0 Specialist Panels ==================== */
/* Eligibility Rules Builder, Idempotent Approval & Confirmation Records, Participant 360 Directory */

import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileCheck2, Plus, ShieldCheck, UserCheck } from 'lucide-react';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
} from '../../../../shared/ocean-ui/OceanPrimitives';
import { useEngagement } from '../../EngagementContext';
import { useEngagementV2 } from '../useEngagementV2';
import { toPersianDigits } from '../../../../core/logic/platformRules';
import type { RegistrationEligibilityRule } from '../types';

export const RegistrationsV2SpecialistPanel: React.FC = () => {
  const { wsPrograms, wsRegistrations, repo } = useEngagement();
  const v2 = useEngagementV2();

  const [programId, setProgramId] = useState(wsPrograms[0]?.id ?? '');
  const [ruleType, setRuleType] = useState<RegistrationEligibilityRule['ruleType']>('required_consent');
  const [ruleDesc, setRuleDesc] = useState('');
  const [ruleFieldId, setRuleFieldId] = useState('fld_consent');

  // Participant 360 extension editor
  const [selectedPartId, setSelectedPartId] = useState(repo.participants[0]?.id ?? '');
  const [newChannel, setNewChannel] = useState<'email' | 'phone' | 'telegram_handle_demo' | 'website'>('phone');
  const [newContactVal, setNewContactVal] = useState('');

  const selectedParticipant = useMemo(
    () => repo.participants.find((p) => p.id === selectedPartId) ?? repo.participants[0] ?? null,
    [repo.participants, selectedPartId]
  );

  const participantExt = useMemo(
    () => v2.wsParticipantExtensions.find((e) => e.participantId === selectedParticipant?.id) ?? null,
    [v2.wsParticipantExtensions, selectedParticipant]
  );

  const partRegistrations = useMemo(
    () =>
      selectedParticipant
        ? wsRegistrations.filter((r) => r.participantId === selectedParticipant.id)
        : [],
    [wsRegistrations, selectedParticipant]
  );

  const handleAddRule = () => {
    if (!programId || !ruleDesc.trim()) return;
    v2.addRegistrationEligibilityRule({
      programId,
      ruleType,
      descriptionFa: ruleDesc.trim(),
      fieldId: ruleType === 'required_consent' || ruleType === 'required_form_answer' ? ruleFieldId : undefined,
      expectedValue: ruleType === 'required_consent' ? true : undefined,
      minTeamSize: ruleType === 'team_size_range' ? 2 : undefined,
      maxTeamSize: ruleType === 'team_size_range' ? 5 : undefined,
    });
    setRuleDesc('');
  };

  const handleAddContactMethod = () => {
    if (!selectedParticipant || !newContactVal.trim()) return;
    const base = participantExt ?? {
      participantId: selectedParticipant.id,
      owningWorkspaceId: wsPrograms[0]?.workspaceId ?? 'ws-personal-main',
      status: 'active' as const,
      contactMethods: [],
      organizationAffiliation: selectedParticipant.organizationLabel,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    v2.upsertParticipantExtension({
      ...base,
      contactMethods: [
        ...base.contactMethods,
        {
          id: `cm-${Date.now().toString(36)}`,
          channel: newChannel,
          value: newContactVal.trim(),
          isPrimary: base.contactMethods.length === 0,
        },
      ],
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    setNewContactVal('');
  };

  return (
    <div className="space-y-5">
      {/* 1. Idempotent Approval & Confirmation Records */}
      <OceanPanel
        title="تأیید یکتا (Idempotent Approval) و گواهی‌های ثبت‌نام (Confirmations)"
        subtitle="تأیید مجدد یک ثبت‌نام تأییدشده هرگز ظرفیت مضاعف مصرف نمی‌کند و برای هر ثبت‌نام تأییدشده، شناسه تأییدیه واجد شرایط Check-In صادر می‌شود."
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2.5">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">صف ثبت‌نام‌های فضای کاری (تأیید با گارد ظرفیت)</h4>
            {wsRegistrations.map((reg) => {
              const part = repo.participants.find((p) => p.id === reg.participantId);
              const prog = wsPrograms.find((p) => p.id === reg.programId);
              const conf = v2.wsConfirmations.find((c) => c.registrationId === reg.id);
              return (
                <div
                  key={reg.id}
                  className="rounded-xl p-3 border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-elevated)] flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-[13px] font-semibold text-[var(--ocean-ink)]">
                      {part?.fullName ?? reg.participantId} — {prog?.title ?? reg.programId}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <OceanStatusBadge
                        tone={reg.status === 'approved' ? 'success' : reg.status === 'waitlisted' ? 'warning' : 'info'}
                        label={reg.status}
                      />
                      {conf && (
                        <span className="font-mono text-[11.5px] text-emerald-700 dark:text-emerald-400">
                          {conf.confirmationNumber}
                        </span>
                      )}
                    </div>
                  </div>
                  <OceanButton
                    size="sm"
                    variant={reg.status === 'approved' ? 'ghost' : 'primary'}
                    icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    onClick={() => v2.approveRegistrationIdempotently(reg.id)}
                  >
                    {reg.status === 'approved' ? 'آزمایش تأیید تکراری (یکتا)' : 'تأیید و صدور تأییدیه'}
                  </OceanButton>
                </div>
              );
            })}
          </div>

          <div className="space-y-2.5">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">
              فهرست تأییدیه‌های صادرشده ({toPersianDigits(v2.wsConfirmations.length)})
            </h4>
            {v2.wsConfirmations.length === 0 ? (
              <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">هنوز تأییدیه‌ای صادر نشده است.</p>
            ) : (
              v2.wsConfirmations.map((c) => {
                const part = repo.participants.find((p) => p.id === c.participantId);
                return (
                  <div
                    key={c.id}
                    className="rounded-xl p-3 border border-[var(--ocean-border-subtle)] flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-[13px] font-bold font-mono text-[var(--ocean-ink)]">{c.confirmationNumber}</p>
                      <p className="text-[12px] text-[var(--ocean-ink-secondary)]">
                        {part?.fullName ?? c.participantId} • تاریخ صدور: {c.issuedAt}
                      </p>
                    </div>
                    <OceanStatusBadge
                      tone={c.checkInEligible ? 'success' : 'neutral'}
                      label={c.status === 'used_for_checkin' ? 'ورود ثبت‌شده' : c.checkInEligible ? 'مجاز برای Check-In' : 'غیرفعال'}
                    />
                  </div>
                );
              })
            )}
          </div>
        </div>
      </OceanPanel>

      {/* 2. Eligibility Rules Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5">
          <OceanPanel title="تعریف قاعده احراز شرایط ثبت‌نام (Eligibility Rules)">
            <div className="space-y-3">
              <OceanField label="برنامه ثبت‌نام">
                <OceanSelect
                  value={programId}
                  onValueChange={setProgramId}
                  options={wsPrograms.map((p) => ({ value: p.id, label: p.title }))}
                />
              </OceanField>
              <OceanField label="نوع قاعده">
                <OceanSelect
                  value={ruleType}
                  onValueChange={(v) => setRuleType(v as RegistrationEligibilityRule['ruleType'])}
                  options={[
                    { value: 'required_consent', label: 'الزام تأیید رضایت‌نامه فرم' },
                    { value: 'team_size_range', label: 'محدوده تعداد اعضای تیم' },
                    { value: 'participant_type_allowed', label: 'محدودیت نوع شرکت‌کننده' },
                    { value: 'required_form_answer', label: 'پاسخ الزامی در فرم' },
                  ]}
                />
              </OceanField>
              {(ruleType === 'required_consent' || ruleType === 'required_form_answer') && (
                <OceanField label="شناسه فیلد فرم">
                  <OceanInput dir="ltr" value={ruleFieldId} onChange={(e) => setRuleFieldId(e.target.value)} />
                </OceanField>
              )}
              <OceanField label="شرح قاعده (نمایش به متقاضی)">
                <OceanInput
                  value={ruleDesc}
                  onChange={(e) => setRuleDesc(e.target.value)}
                  placeholder="مثلاً: تأیید تعهدنامه حضور در کارگاه الزامی است."
                />
              </OceanField>
              <OceanButton variant="primary" className="w-full" icon={<Plus className="w-4 h-4" />} onClick={handleAddRule}>
                افزودن قاعده احراز شرایط
              </OceanButton>
            </div>
          </OceanPanel>
        </div>

        <div className="lg:col-span-7">
          <OceanPanel title="قواعد احراز شرایط فعال و پروفایل ۳۶۰ درجه شرکت‌کننده">
            <div className="space-y-3 mb-5">
              {v2.wsEligibilityRules.map((r) => (
                <div key={r.id} className="rounded-xl p-3 border border-[var(--ocean-border-subtle)] flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-semibold text-[var(--ocean-ink)]">{r.descriptionFa}</p>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">نوع: {r.ruleType} • برنامه: {r.programId}</p>
                  </div>
                  <OceanStatusBadge tone="info" label="فعال" />
                </div>
              ))}
            </div>

            <div className="border-t border-[var(--ocean-border-subtle)] pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-[var(--ocean-primary)]" />
                  پرونده ۳۶۰ درجه شرکت‌کننده و راه‌های ارتباطی
                </h4>
                <OceanSelect
                  value={selectedParticipant?.id ?? ''}
                  onValueChange={setSelectedPartId}
                  options={repo.participants.map((p) => ({ value: p.id, label: p.fullName }))}
                  className="w-56"
                />
              </div>

              {selectedParticipant && (
                <div className="space-y-3">
                  <div className="rounded-xl p-3 bg-[var(--ocean-surface-elevated)] border border-[var(--ocean-border-subtle)] text-[12.5px] flex flex-wrap gap-4">
                    <span>نام: <strong>{selectedParticipant.fullName}</strong></span>
                    <span>سازمان: <strong>{selectedParticipant.organizationLabel ?? '—'}</strong></span>
                    <span>تعداد ثبت‌نام در این فضا: <strong className="tabular-nums">{toPersianDigits(partRegistrations.length)}</strong></span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(participantExt?.contactMethods ?? []).map((cm) => (
                      <OceanStatusBadge key={cm.id} tone={cm.isPrimary ? 'info' : 'neutral'} label={`${cm.channel}: ${cm.value}`} />
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <OceanSelect
                      value={newChannel}
                      onValueChange={(v) => setNewChannel(v as typeof newChannel)}
                      options={[
                        { value: 'phone', label: 'تلفن همراه' },
                        { value: 'email', label: 'ایمیل' },
                        { value: 'telegram_handle_demo', label: 'شناسه پیام‌رسان (نمایشی)' },
                        { value: 'website', label: 'وب‌سایت' },
                      ]}
                    />
                    <OceanInput
                      value={newContactVal}
                      onChange={(e) => setNewContactVal(e.target.value)}
                      placeholder="مقدار تماس جدید..."
                    />
                    <OceanButton variant="secondary" icon={<Plus className="w-3.5 h-3.5" />} onClick={handleAddContactMethod}>
                      افزودن راه ارتباطی
                    </OceanButton>
                  </div>
                </div>
              )}
            </div>
          </OceanPanel>
        </div>
      </div>
    </div>
  );
};
