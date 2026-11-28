import React, { useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  CheckCircle2,
  ClipboardCheck,
  History,
  Plus,
  RefreshCcw,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { useTadbir } from '../../../core/context/TadbirContext';
import { toPersianDigits } from '../../../core/logic/platformRules';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanDialog } from '../../../shared/ocean-ui/OceanOverlays';
import { OceanDataTable, type OceanColumn } from '../../../shared/ocean-ui/OceanDataTable';
import { useEngagement } from '../EngagementContext';
import { computeProgramCapacity } from '../rules';
import { EngagementToolbar } from '../components/EngagementToolbar';
import { SharedFormRenderer } from '../components/SharedFormRenderer';
import { RegistrationsV2SpecialistPanel } from '../v2/components/RegistrationsV2Panels';
import type {
  Participant,
  ParticipantType,
  RegistrationProgram,
  RegistrationRecord,
  RegistrationStatus,
  Team,
} from '../types';

const REG_STATUS_META: Record<
  RegistrationStatus,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }
> = {
  draft: { label: 'پیش‌نویس', tone: 'neutral' },
  submitted: { label: 'ارسال‌شده', tone: 'info' },
  pending_review: { label: 'در انتظار بررسی', tone: 'warning' },
  approved: { label: 'تأییدشده', tone: 'success' },
  rejected: { label: 'ردشده', tone: 'danger' },
  waitlisted: { label: 'فهرست انتظار', tone: 'warning' },
  cancelled: { label: 'لغوشده', tone: 'neutral' },
  withdrawn: { label: 'انصراف شرکت‌کننده', tone: 'neutral' },
};

const TARGET_LABELS: Record<RegistrationProgram['targetType'], string> = {
  event: 'رویداد',
  competition: 'مسابقه',
  challenge: 'چالش',
  session: 'نشست',
};

export const RegistrationsModulePage: React.FC = () => {
  const { pushToast } = useTadbir();
  const {
    repo,
    wsPrograms,
    wsRegistrations,
    wsTeams,
    wsForms,
    wsEvents,
    wsCompetitions,
    wsChallenges,
    canManageRole,
    canReviewRole,
    upsertParticipant,
    createTeam,
    createRegistrationProgram,
    registerParticipant,
    transitionRegistration,
    promoteWaitlistedRegistration,
  } = useEngagement();

  const [activeTab, setActiveTab] = useState<string>('registrations');
  const [programFilter, setProgramFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Register modal
  const [regModalProgramId, setRegModalProgramId] = useState<string>('');
  const [regParticipantId, setRegParticipantId] = useState<string>(repo.participants[0]?.id ?? '');
  const [regTeamId, setRegTeamId] = useState<string>('');

  // Reconsideration modal (explicit rejected -> approved flow)
  const [reconsiderTarget, setReconsiderTarget] = useState<RegistrationRecord | null>(null);
  const [reconsiderReason, setReconsiderReason] = useState('');

  // History modal
  const [historyTarget, setHistoryTarget] = useState<RegistrationRecord | null>(null);

  // Create Participant modal
  const [partModalOpen, setPartModalOpen] = useState(false);
  const [pName, setPName] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pType, setPType] = useState<ParticipantType>('individual');
  const [pOrg, setPOrg] = useState('');

  // Create Team modal
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [tName, setTName] = useState('');
  const [tLeaderId, setTLeaderId] = useState(repo.participants[0]?.id ?? '');
  const [tMemberIds, setTMemberIds] = useState<string[]>([]);
  const [tMax, setTMax] = useState('4');
  const [tTargetType, setTTargetType] = useState<'competition' | 'challenge'>('competition');
  const [tTargetId, setTTargetId] = useState(wsCompetitions[0]?.id ?? wsChallenges[0]?.id ?? '');

  // Create Program modal
  const [progModalOpen, setProgModalOpen] = useState(false);
  const [progTitle, setProgTitle] = useState('');
  const [progTargetType, setProgTargetType] = useState<RegistrationProgram['targetType']>('event');
  const [progTargetId, setProgTargetId] = useState(wsEvents[0]?.id ?? '');
  const [progFormId, setProgFormId] = useState(wsForms[0]?.id ?? '');
  const [progCapacity, setProgCapacity] = useState('30');
  const [progPolicy, setProgPolicy] = useState<'auto' | 'manual'>('manual');
  const [progWaitlist, setProgWaitlist] = useState(true);

  const filteredRegistrations = useMemo(() => {
    return wsRegistrations.filter((r) => {
      if (programFilter !== 'all' && r.programId !== programFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      return true;
    });
  }, [wsRegistrations, programFilter, statusFilter]);

  const activeRegProgram = useMemo(
    () => wsPrograms.find((p) => p.id === regModalProgramId) ?? null,
    [wsPrograms, regModalProgramId]
  );

  const activeRegFormVersion = useMemo(() => {
    if (!activeRegProgram) return null;
    const f = repo.forms.find((x) => x.id === activeRegProgram.formId);
    return f?.versions.find((v) => v.id === activeRegProgram.formVersionId) ?? f?.versions[0] ?? null;
  }, [activeRegProgram, repo.forms]);

  const handleCreateParticipant = () => {
    if (!pName.trim() || !pEmail.trim()) {
      pushToast({ tone: 'warning', title: 'نام و ایمیل شرکت‌کننده الزامی است' });
      return;
    }
    upsertParticipant({
      fullName: pName,
      email: pEmail,
      phone: pPhone || '09120000000',
      type: pType,
      organizationLabel: pOrg,
    });
    pushToast({
      tone: 'success',
      title: 'پروفایل شرکت‌کننده ثبت شد',
      description: 'بدون ایجاد حساب کاربری تدبیر و قابل استفاده در همه ماژول‌ها',
    });
    setPartModalOpen(false);
    setPName('');
    setPEmail('');
    setPPhone('');
    setPOrg('');
  };

  const handleCreateTeam = () => {
    const targetId =
      tTargetId ||
      (tTargetType === 'competition' ? wsCompetitions[0]?.id : wsChallenges[0]?.id) ||
      'generic-target';
    const res = createTeam({
      name: tName,
      leaderParticipantId: tLeaderId,
      memberParticipantIds: tMemberIds,
      maxMembers: Math.max(2, Number(tMax) || 4),
      targetType: tTargetType,
      targetId,
    });
    if (res.ok) {
      setTeamModalOpen(false);
      setTName('');
      setTMemberIds([]);
    } else {
      pushToast({ tone: 'warning', title: 'خطا در ایجاد تیم', description: res.message });
    }
  };

  const handleCreateProgram = () => {
    const form = wsForms.find((f) => f.id === progFormId) ?? wsForms[0];
    if (!form) {
      pushToast({ tone: 'warning', title: 'ابتدا یک فرم منتشرشده در فضای کاری بسازید' });
      return;
    }
    const res = createRegistrationProgram({
      targetType: progTargetType,
      targetId: progTargetId || 'standalone',
      title: progTitle.trim() || 'برنامه ثبت‌نام جدید',
      openAt: new Date().toISOString().slice(0, 10),
      closeAt: '2027-01-01',
      eligibilityCriteria: 'عموم علاقه‌مندان واجد شرایط',
      participantMode: 'both',
      capacity: Math.max(1, Number(progCapacity) || 20),
      capacityConsumingStatuses: ['approved'],
      waitlistEnabled: progWaitlist,
      requiredInfoNote: 'تکمیل فرم متصل‌شده الزامی است.',
      formId: form.id,
      formVersionId: form.currentVersionId,
      approvalPolicy: progPolicy,
      cancellationAllowed: true,
      maxRegistrationsPerParticipant: 1,
      minTeamSize: 2,
      maxTeamSize: 5,
      isOpen: true,
    });
    if (res.ok) {
      setProgModalOpen(false);
      setProgTitle('');
    }
  };

  const registrationColumns: OceanColumn<RegistrationRecord>[] = [
    {
      id: 'participant',
      label: 'شرکت‌کننده / تیم',
      render: (r) => {
        const p = repo.participants.find((x) => x.id === r.participantId);
        const t = r.teamId ? wsTeams.find((x) => x.id === r.teamId) : null;
        return (
          <div>
            <p className="font-semibold text-[var(--ocean-ink)]">{p?.fullName ?? r.participantId}</p>
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
              {t ? `تیم: ${t.name}` : p?.email}
            </p>
          </div>
        );
      },
    },
    {
      id: 'program',
      label: 'برنامه ثبت‌نام',
      groupValue: (r) => wsPrograms.find((p) => p.id === r.programId)?.title ?? r.programId,
      render: (r) => {
        const prog = wsPrograms.find((p) => p.id === r.programId);
        return (
          <div>
            <p className="text-[12.5px] font-medium">{prog?.title ?? r.programId}</p>
            <span className="text-[11px] text-[var(--ocean-ink-muted)]">
              نوع هدف: {TARGET_LABELS[r.targetType]}
            </span>
          </div>
        );
      },
    },
    {
      id: 'status',
      label: 'وضعیت چرخه ثبت‌نام',
      render: (r) => (
        <OceanStatusBadge
          tone={REG_STATUS_META[r.status].tone}
          label={REG_STATUS_META[r.status].label}
        />
      ),
    },
    {
      id: 'updated',
      label: 'بروزرسانی',
      render: (r) => <span className="tabular-nums text-[12px]">{toPersianDigits(r.updatedAt)}</span>,
    },
    {
      id: 'actions',
      label: 'انتقال وضعیت مجاز',
      align: 'left',
      render: (r) => (
        <div className="flex items-center justify-end gap-1 flex-wrap">
          {canReviewRole && (r.status === 'pending_review' || r.status === 'submitted') && (
            <>
              <OceanButton
                size="sm"
                variant="primary"
                icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                onClick={() =>
                  transitionRegistration({
                    registrationId: r.id,
                    toStatus: 'approved',
                    reason: 'تأیید توسط بازبین در صف بررسی',
                  })
                }
              >
                تأیید
              </OceanButton>
              <OceanButton
                size="sm"
                variant="secondary"
                icon={<XCircle className="w-3.5 h-3.5 text-rose-600" />}
                onClick={() =>
                  transitionRegistration({
                    registrationId: r.id,
                    toStatus: 'rejected',
                    reason: 'عدم احراز شرایط پذیرش',
                  })
                }
              >
                رد
              </OceanButton>
            </>
          )}
          {canReviewRole && r.status === 'waitlisted' && (
            <OceanButton
              size="sm"
              variant="primary"
              icon={<ArrowUpCircle className="w-3.5 h-3.5" />}
              onClick={() => promoteWaitlistedRegistration(r.id)}
            >
              ارتقا از انتظار
            </OceanButton>
          )}
          {canReviewRole && r.status === 'rejected' && (
            <OceanButton
              size="sm"
              variant="secondary"
              icon={<RefreshCcw className="w-3.5 h-3.5" />}
              onClick={() => {
                setReconsiderTarget(r);
                setReconsiderReason('');
              }}
            >
              بازبینی مجدد
            </OceanButton>
          )}
          {(r.status === 'approved' || r.status === 'waitlisted' || r.status === 'pending_review') && (
            <OceanButton
              size="sm"
              variant="ghost"
              onClick={() =>
                transitionRegistration({
                  registrationId: r.id,
                  toStatus: 'cancelled',
                  reason: 'لغو ثبت‌نام و آزادسازی ظرفیت',
                })
              }
            >
              لغو
            </OceanButton>
          )}
          <OceanButton
            size="sm"
            variant="ghost"
            icon={<History className="w-3.5 h-3.5" />}
            onClick={() => setHistoryTarget(r)}
            title="تاریخچه وضعیت"
          />
        </div>
      ),
    },
  ];

  const participantColumns: OceanColumn<Participant>[] = [
    {
      id: 'name',
      label: 'نام شرکت‌کننده',
      sortable: true,
      sortValue: (p) => p.fullName,
      render: (p) => (
        <div>
          <p className="font-semibold text-[var(--ocean-ink)]">{p.fullName}</p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">{p.organizationLabel || 'شرکت‌کننده مستقل'}</p>
        </div>
      ),
    },
    {
      id: 'contact',
      label: 'تماس',
      render: (p) => (
        <div className="text-[12px]" dir="ltr">
          <p>{p.email}</p>
          <p className="text-[var(--ocean-ink-muted)]">{p.phone}</p>
        </div>
      ),
    },
    {
      id: 'identity',
      label: 'رابطه با حساب تدبیر',
      render: (p) => (
        <OceanStatusBadge
          tone={p.tadbirUserId ? 'info' : 'neutral'}
          label={p.tadbirUserId ? 'کاربر موجود تدبیر' : 'شرکت‌کننده خارجی (بدون حساب تدبیر)'}
        />
      ),
    },
    {
      id: 'count',
      label: 'تعداد ثبت‌نام‌ها',
      render: (p) => (
        <span className="tabular-nums font-semibold">
          {toPersianDigits(wsRegistrations.filter((r) => r.participantId === p.id).length)}
        </span>
      ),
    },
  ];

  const teamColumns: OceanColumn<Team>[] = [
    {
      id: 'name',
      label: 'نام تیم',
      render: (t) => (
        <div>
          <p className="font-semibold text-[var(--ocean-ink)]">{t.name}</p>
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">
            مستقل از عضویت سازمان و فضای کاری
          </p>
        </div>
      ),
    },
    {
      id: 'leader',
      label: 'سرپرست تیم',
      render: (t) => repo.participants.find((p) => p.id === t.leaderParticipantId)?.fullName ?? t.leaderParticipantId,
    },
    {
      id: 'members',
      label: 'اعضا',
      render: (t) => (
        <div className="text-[12px]">
          <span className="font-semibold tabular-nums">
            {toPersianDigits(t.memberParticipantIds.length)} از {toPersianDigits(t.maxMembers)} نفر
          </span>
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">
            {t.memberParticipantIds
              .map((id) => repo.participants.find((p) => p.id === id)?.fullName ?? id)
              .join('، ')}
          </p>
        </div>
      ),
    },
    {
      id: 'target',
      label: 'حوزه فعالیت',
      render: (t) => (
        <OceanStatusBadge
          tone="info"
          label={t.targetType === 'competition' ? 'مسابقه' : 'چالش'}
        />
      ),
    },
  ];

  return (
    <PageSurface className="space-y-5">
      <PageHeader
        eyebrow="قابلیت اشتراکی ثبت‌نام، شرکت‌کنندگان و تیم‌ها"
        title="سیستم ثبت‌نام یکپارچه، ظرفیت، صف انتظار و تیم‌های مستقل"
        subtitle="مدیریت مشترک ثبت‌نام رویدادها، مسابقات و چالش‌ها متصل به نسخه‌های منتشرشده فرم‌ساز، کنترل ظرفیت و ارتقای صریح از صف انتظار، بدون ایجاد حساب کاربری تکراری برای ثبت‌نام‌کنندگان خارجی."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <OceanButton
              variant="secondary"
              icon={<UserPlus className="w-4 h-4" />}
              onClick={() => setPartModalOpen(true)}
            >
              شرکت‌کننده جدید
            </OceanButton>
            <OceanButton
              variant="secondary"
              icon={<Users className="w-4 h-4" />}
              onClick={() => setTeamModalOpen(true)}
            >
              ایجاد تیم
            </OceanButton>
            {canManageRole && (
              <OceanButton
                variant="primary"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => setProgModalOpen(true)}
              >
                برنامه ثبت‌نام جدید
              </OceanButton>
            )}
          </div>
        }
      />

      <EngagementToolbar moduleLabel="سیستم ثبت‌نام" />

      <OceanSegmentedTabs
        activeId={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'registrations', label: 'فهرست ثبت‌نام‌ها', count: wsRegistrations.length },
          { id: 'programs', label: 'برنامه‌ها و ظرفیت‌ها', count: wsPrograms.length },
          { id: 'participants', label: 'شرکت‌کنندگان مشترک', count: repo.participants.length },
          { id: 'teams', label: 'تیم‌های مستقل', count: wsTeams.length },
          { id: 'v2_specialist', label: 'احراز شرایط، تأییدیه و ۳۶۰°' },
        ]}
      />

      {/* Programs & Capacity Cards */}
      {activeTab === 'programs' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {wsPrograms.map((prog) => {
            const cap = computeProgramCapacity(prog, wsRegistrations);
            const pct = Math.min(100, Math.round((cap.consumedCapacity / Math.max(1, prog.capacity)) * 100));
            const linkedForm = repo.forms.find((f) => f.id === prog.formId);
            const linkedVer = linkedForm?.versions.find((v) => v.id === prog.formVersionId);
            return (
              <OceanWidget key={prog.id} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[15px] font-bold text-[var(--ocean-ink)]">{prog.title}</h3>
                      <OceanStatusBadge tone="info" label={TARGET_LABELS[prog.targetType]} />
                    </div>
                    <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-1">
                      فرم متصل: {linkedForm?.title ?? '—'} (نسخه v{toPersianDigits(linkedVer?.versionNumber ?? 1)}) · سیاست تأیید:{' '}
                      {prog.approvalPolicy === 'auto' ? 'خودکار' : 'بررسی دستی'}
                    </p>
                  </div>
                  <OceanStatusBadge
                    tone={cap.isFull ? 'warning' : 'success'}
                    label={cap.isFull ? 'ظرفیت تکمیل (صف انتظار)' : 'ظرفیت باز'}
                  />
                </div>

                {/* Capacity Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-[var(--ocean-ink-secondary)]">مصرف ظرفیت تأییدشده</span>
                    <span className="tabular-nums font-semibold">
                      {toPersianDigits(cap.consumedCapacity)} از {toPersianDigits(prog.capacity)} نفر (
                      {toPersianDigits(cap.waitlistedCount)} در انتظار · {toPersianDigits(cap.submittedCount)} در بررسی)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--ocean-border-subtle)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        cap.isFull ? 'bg-amber-500' : 'bg-[var(--ocean-primary)]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                    بازه: {toPersianDigits(prog.openAt)} تا {toPersianDigits(prog.closeAt)}
                  </span>
                  <OceanButton
                    size="sm"
                    variant="primary"
                    icon={<ClipboardCheck className="w-3.5 h-3.5" />}
                    onClick={() => setRegModalProgramId(prog.id)}
                  >
                    ثبت‌نام در این برنامه
                  </OceanButton>
                </div>
              </OceanWidget>
            );
          })}
        </div>
      )}

      {/* Registrations Table */}
      {activeTab === 'registrations' && (
        <OceanWidget className="space-y-3">
          <div className="flex items-center flex-wrap gap-2 justify-between">
            <div className="flex items-center flex-wrap gap-2">
              <OceanSelect
                aria-label="فیلتر برنامه ثبت‌نام"
                fullWidth={false}
                className="h-9 text-[12px]"
                value={programFilter}
                onChange={(e) => setProgramFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'همه برنامه‌های ثبت‌نام' },
                  ...wsPrograms.map((p) => ({ value: p.id, label: p.title })),
                ]}
              />
              <OceanSelect
                aria-label="فیلتر وضعیت ثبت‌نام"
                fullWidth={false}
                className="h-9 text-[12px]"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'همه وضعیت‌ها' },
                  ...Object.entries(REG_STATUS_META).map(([value, meta]) => ({
                    value,
                    label: meta.label,
                  })),
                ]}
              />
            </div>

            {wsPrograms[0] && (
              <OceanButton
                size="sm"
                variant="primary"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setRegModalProgramId(wsPrograms[0].id)}
              >
                ثبت‌نام سریع جدید
              </OceanButton>
            )}
          </div>

          <OceanDataTable
            tableId="engagement-registrations-table"
            rows={filteredRegistrations}
            columns={registrationColumns}
            searchPlaceholder="جستجو در نام شرکت‌کننده یا برنامه..."
            searchPredicate={(r, q) => {
              const p = repo.participants.find((x) => x.id === r.participantId);
              const prog = wsPrograms.find((x) => x.id === r.programId);
              return (
                (p?.fullName.toLowerCase().includes(q) ?? false) ||
                (prog?.title.toLowerCase().includes(q) ?? false)
              );
            }}
            enableViewConfig={false}
          />
        </OceanWidget>
      )}

      {/* Shared Participants Directory */}
      {activeTab === 'participants' && (
        <OceanWidget>
          <OceanDataTable
            tableId="engagement-participants-table"
            rows={repo.participants}
            columns={participantColumns}
            searchPlaceholder="جستجو در نام، ایمیل یا تلفن..."
            searchPredicate={(p, q) =>
              p.fullName.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)
            }
            enableViewConfig={false}
          />
        </OceanWidget>
      )}

      {/* Teams Directory */}
      {activeTab === 'teams' && (
        <OceanWidget>
          <OceanDataTable
            tableId="engagement-teams-table"
            rows={wsTeams}
            columns={teamColumns}
            searchPlaceholder="جستجو در نام تیم..."
            searchPredicate={(t, q) => t.name.toLowerCase().includes(q)}
            enableViewConfig={false}
          />
        </OceanWidget>
      )}

      {/* Engagement 2.0 Specialist Panel */}
      {activeTab === 'v2_specialist' && <RegistrationsV2SpecialistPanel />}

      {/* Modal: Register Participant with Pinned Form Version */}
      <OceanDialog
        open={Boolean(activeRegProgram)}
        onClose={() => setRegModalProgramId('')}
        title={activeRegProgram ? `ثبت‌نام در «${activeRegProgram.title}»` : 'ثبت‌نام'}
        description="ثبت‌نام از طریق نسخه قفل‌شده فرم متصل انجام می‌شود و ظرفیت و صف انتظار به‌صورت خودکار محاسبه می‌گردد."
        maxWidthClass="max-w-2xl"
      >
        {activeRegProgram && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <OceanField label="شرکت‌کننده" required>
                <OceanSelect
                  value={regParticipantId}
                  onChange={(e) => setRegParticipantId(e.target.value)}
                  options={repo.participants.map((p) => ({
                    value: p.id,
                    label: `${p.fullName} (${p.email})`,
                  }))}
                />
              </OceanField>
              {activeRegProgram.participantMode !== 'individual' && (
                <OceanField label="تیم مرتبط (اختیاری)">
                  <OceanSelect
                    value={regTeamId}
                    onChange={(e) => setRegTeamId(e.target.value)}
                    options={[
                      { value: '', label: 'ثبت‌نام فردی (بدون تیم)' },
                      ...wsTeams.map((t) => ({ value: t.id, label: t.name })),
                    ]}
                  />
                </OceanField>
              )}
            </div>

            {activeRegFormVersion ? (
              <SharedFormRenderer
                version={activeRegFormVersion}
                allowDraft={false}
                submitLabel="تکمیل فرم و ثبت‌نام نهایی"
                onSubmit={({ answers, attachments }) => {
                  const res = registerParticipant({
                    programId: activeRegProgram.id,
                    participantId: regParticipantId,
                    teamId: regTeamId || undefined,
                    answers,
                    attachments,
                  });
                  if (res.ok) setRegModalProgramId('');
                  return res;
                }}
              />
            ) : (
              <OceanButton
                variant="primary"
                onClick={() => {
                  const res = registerParticipant({
                    programId: activeRegProgram.id,
                    participantId: regParticipantId,
                    teamId: regTeamId || undefined,
                  });
                  if (res.ok) setRegModalProgramId('');
                }}
              >
                ثبت نهایی ثبت‌نام
              </OceanButton>
            )}
          </div>
        )}
      </OceanDialog>

      {/* Modal: Explicit Reconsideration (rejected -> approved) */}
      <OceanDialog
        open={Boolean(reconsiderTarget)}
        onClose={() => setReconsiderTarget(null)}
        title="بازبینی صریح ثبت‌نام ردشده"
        description="طبق قوانین چرخه ثبت‌نام، انتقال از وضعیت ردشده به تأییدشده نیازمند ثبت صریح دلیل بازبینی توسط نقش مجاز است."
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setReconsiderTarget(null)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              disabled={!reconsiderReason.trim()}
              onClick={() => {
                if (!reconsiderTarget) return;
                const res = transitionRegistration({
                  registrationId: reconsiderTarget.id,
                  toStatus: 'approved',
                  reason: `بازبینی صریح: ${reconsiderReason.trim()}`,
                  explicitReconsideration: true,
                });
                if (res.ok) setReconsiderTarget(null);
              }}
            >
              تأیید پس از بازبینی
            </OceanButton>
          </>
        }
      >
        <OceanField label="دلیل بازبینی و تأیید مجدد" required>
          <OceanTextarea
            rows={3}
            value={reconsiderReason}
            onChange={(e) => setReconsiderReason(e.target.value)}
            placeholder="مثلاً: مدارک تکمیلی شرکت‌کننده ارسال و توسط کمیته بررسی تأیید شد."
          />
        </OceanField>
      </OceanDialog>

      {/* Modal: Status History Audit */}
      <OceanDialog
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title="تاریخچه انتقال‌های وضعیت ثبت‌نام"
      >
        {historyTarget && (
          <div className="space-y-2.5">
            {historyTarget.statusHistory.map((h, i) => (
              <div
                key={i}
                className="rounded-[12px] border border-[var(--ocean-border)] bg-[var(--ocean-panel)] p-3 text-[12.5px] space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--ocean-ink)]">
                    {h.from ? REG_STATUS_META[h.from].label : 'شروع'} ← {REG_STATUS_META[h.to].label}
                  </span>
                  <span className="text-[11.5px] text-[var(--ocean-ink-muted)] tabular-nums">
                    {toPersianDigits(h.changedAt)}
                  </span>
                </div>
                <p className="text-[var(--ocean-ink-secondary)]">توسط: {h.changedBy}</p>
                {h.reason && <p className="text-[12px] text-[var(--ocean-ink-muted)]">{h.reason}</p>}
              </div>
            ))}
          </div>
        )}
      </OceanDialog>

      {/* Modal: Create Participant */}
      <OceanDialog
        open={partModalOpen}
        onClose={() => setPartModalOpen(false)}
        title="افزودن شرکت‌کننده مشترک جدید"
        description="شرکت‌کننده خارجی بدون ایجاد حساب کاربری تدبیر ثبت می‌شود و در رویدادها، مسابقات، چالش‌ها و نظرسنجی‌ها قابل استفاده است."
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setPartModalOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleCreateParticipant}>
              ذخیره شرکت‌کننده
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3">
          <OceanField label="نام و نام خانوادگی" required>
            <OceanInput value={pName} onChange={(e) => setPName(e.target.value)} />
          </OceanField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OceanField label="ایمیل" required>
              <OceanInput dir="ltr" value={pEmail} onChange={(e) => setPEmail(e.target.value)} />
            </OceanField>
            <OceanField label="شماره تماس">
              <OceanInput dir="ltr" value={pPhone} onChange={(e) => setPPhone(e.target.value)} />
            </OceanField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OceanField label="نوع شرکت‌کننده">
              <OceanSelect
                value={pType}
                onChange={(e) => setPType(e.target.value as ParticipantType)}
                options={[
                  { value: 'individual', label: 'فردی' },
                  { value: 'team_representative', label: 'نماینده تیم' },
                  { value: 'organization_representative', label: 'نماینده سازمان' },
                ]}
              />
            </OceanField>
            <OceanField label="نام سازمان / مجموعه (اختیاری)">
              <OceanInput value={pOrg} onChange={(e) => setPOrg(e.target.value)} />
            </OceanField>
          </div>
        </div>
      </OceanDialog>

      {/* Modal: Create Team */}
      <OceanDialog
        open={teamModalOpen}
        onClose={() => setTeamModalOpen(false)}
        title="ایجاد تیم مسابقه / چالش"
        description="عضویت در تیم مستقل از عضویت سازمان یا فضای کاری تدبیر است."
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setTeamModalOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleCreateTeam}>
              ثبت تیم
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3">
          <OceanField label="نام تیم" required>
            <OceanInput value={tName} onChange={(e) => setTName(e.target.value)} placeholder="مثلاً: تیم نوآوران اقیانوس" />
          </OceanField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OceanField label="حوزه فعالیت">
              <OceanSelect
                value={tTargetType}
                onChange={(e) => setTTargetType(e.target.value as 'competition' | 'challenge')}
                options={[
                  { value: 'competition', label: 'مسابقه' },
                  { value: 'challenge', label: 'چالش' },
                ]}
              />
            </OceanField>
            <OceanField label="حداکثر تعداد اعضا">
              <OceanInput type="number" min={2} max={12} value={tMax} onChange={(e) => setTMax(e.target.value)} />
            </OceanField>
          </div>
          <OceanField label="سرپرست تیم">
            <OceanSelect
              value={tLeaderId}
              onChange={(e) => setTLeaderId(e.target.value)}
              options={repo.participants.map((p) => ({ value: p.id, label: p.fullName }))}
            />
          </OceanField>
          <OceanField label="سایر اعضای تیم">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto p-2 rounded-[12px] border border-[var(--ocean-border)]">
              {repo.participants.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-[12.5px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tMemberIds.includes(p.id) || p.id === tLeaderId}
                    disabled={p.id === tLeaderId}
                    onChange={(e) =>
                      setTMemberIds((prev) =>
                        e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id)
                      )
                    }
                    className="accent-[var(--ocean-primary)]"
                  />
                  <span>{p.fullName}</span>
                </label>
              ))}
            </div>
          </OceanField>
        </div>
      </OceanDialog>

      {/* Modal: Create Registration Program */}
      <OceanDialog
        open={progModalOpen}
        onClose={() => setProgModalOpen(false)}
        title="ایجاد برنامه ثبت‌نام اشتراکی"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setProgModalOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleCreateProgram}>
              ایجاد برنامه
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3">
          <OceanField label="عنوان برنامه ثبت‌نام" required>
            <OceanInput value={progTitle} onChange={(e) => setProgTitle(e.target.value)} placeholder="مثلاً: ثبت‌نام کارگاه تخصصی طراحی محصول" />
          </OceanField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OceanField label="نوع هدف">
              <OceanSelect
                value={progTargetType}
                onChange={(e) => setProgTargetType(e.target.value as RegistrationProgram['targetType'])}
                options={[
                  { value: 'event', label: 'رویداد' },
                  { value: 'competition', label: 'مسابقه' },
                  { value: 'challenge', label: 'چالش' },
                ]}
              />
            </OceanField>
            <OceanField label="موجودیت هدف">
              <OceanSelect
                value={progTargetId}
                onChange={(e) => setProgTargetId(e.target.value)}
                options={
                  progTargetType === 'event'
                    ? wsEvents.map((e) => ({ value: e.id, label: e.title }))
                    : progTargetType === 'competition'
                      ? wsCompetitions.map((c) => ({ value: c.id, label: c.title }))
                      : wsChallenges.map((c) => ({ value: c.id, label: c.title }))
                }
              />
            </OceanField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <OceanField label="فرم متصل (نسخه فعلی)">
              <OceanSelect
                value={progFormId}
                onChange={(e) => setProgFormId(e.target.value)}
                options={wsForms.map((f) => ({ value: f.id, label: f.title }))}
              />
            </OceanField>
            <OceanField label="ظرفیت کل">
              <OceanInput type="number" min={1} value={progCapacity} onChange={(e) => setProgCapacity(e.target.value)} />
            </OceanField>
            <OceanField label="سیاست تأیید">
              <OceanSelect
                value={progPolicy}
                onChange={(e) => setProgPolicy(e.target.value as 'auto' | 'manual')}
                options={[
                  { value: 'manual', label: 'بررسی دستی' },
                  { value: 'auto', label: 'تأیید خودکار' },
                ]}
              />
            </OceanField>
          </div>
          <label className="flex items-center gap-2 text-[13px] cursor-pointer">
            <input
              type="checkbox"
              checked={progWaitlist}
              onChange={(e) => setProgWaitlist(e.target.checked)}
              className="accent-[var(--ocean-primary)]"
            />
            فعال‌سازی فهرست انتظار پس از تکمیل ظرفیت
          </label>
        </div>
      </OceanDialog>
    </PageSurface>
  );
};
