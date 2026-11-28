/* ==================== Events 2.0 Specialist Panels ==================== */
/* Venues, Tracks & Speakers Directory, Schedule Conflict Detector, Independent Session
   Enrollment & Capacity/Waitlist, Duplicate-Guarded Check-In, Announcements & Resources */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardList,
  Megaphone,
  Mic2,
  Plus,
  Users,
} from 'lucide-react';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
} from '../../../../shared/ocean-ui/OceanPrimitives';
import { useEngagement } from '../../EngagementContext';
import { useEngagementV2 } from '../useEngagementV2';
import { toPersianDigits } from '../../../../core/logic/platformRules';
import type { EventResourceRequirement, EventVenue } from '../types';

export const EventsV2SpecialistPanel: React.FC<{ activeEventId?: string }> = ({ activeEventId }) => {
  const { wsEvents, repo } = useEngagement();
  const v2 = useEngagementV2();

  const [eventId, setEventId] = useState(activeEventId || wsEvents[0]?.id || '');
  const event = useMemo(
    () => wsEvents.find((e) => e.id === eventId) ?? wsEvents[0] ?? null,
    [wsEvents, eventId]
  );

  // Venue draft
  const [venueName, setVenueName] = useState('');
  const [venueType, setVenueType] = useState<EventVenue['venueType']>('hybrid');
  const [venueRoom, setVenueRoom] = useState('');
  const [venueCapacity, setVenueCapacity] = useState('50');

  // Speaker draft
  const [speakerName, setSpeakerName] = useState('');
  const [speakerRole, setSpeakerRole] = useState('');
  const [speakerOrg, setSpeakerOrg] = useState('');

  // Session enrollment & check-in
  const [enrollSessionId, setEnrollSessionId] = useState(event?.sessions[0]?.id ?? '');
  const [enrollPartId, setEnrollPartId] = useState(repo.participants[1]?.id ?? repo.participants[0]?.id ?? '');

  // Announcement draft
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');

  // Resource draft
  const [resTitle, setResTitle] = useState('');
  const [resCategory, setResCategory] = useState<EventResourceRequirement['category']>('av_equipment');
  const [resQty, setResQty] = useState('1');

  const eventSessions = event?.sessions ?? [];
  const eventSessionExts = useMemo(
    () => v2.wsSessionExtensions.filter((e) => e.eventId === event?.id),
    [v2.wsSessionExtensions, event]
  );

  const conflicts = useMemo(
    () =>
      event
        ? v2.detectEventScheduleConflicts({
            sessions: event.sessions,
            sessionExtensions: eventSessionExts,
          })
        : [],
    [event, eventSessionExts, v2]
  );

  const enrollments = useMemo(
    () => v2.wsSessionEnrollments.filter((e) => e.eventId === event?.id),
    [v2.wsSessionEnrollments, event]
  );
  const announcements = useMemo(
    () => v2.wsEventAnnouncements.filter((a) => a.eventId === event?.id),
    [v2.wsEventAnnouncements, event]
  );
  const resources = useMemo(
    () => v2.wsEventResources.filter((r) => r.eventId === event?.id),
    [v2.wsEventResources, event]
  );

  return (
    <div className="space-y-5">
      {/* Event Selector & Schedule Conflict Detector */}
      <OceanPanel
        title="برنامه‌ریزی تخصصی رویداد ۲.۰ و تشخیص خودکار تداخل زمان‌بندی"
        subtitle="بررسی هم‌پوشانی سالن/مکان و سخنران در نشست‌های رویداد، مدیریت ظرفیت مستقل هر نشست و جلوگیری از ورود تکراری."
        actions={
          <OceanSelect
            value={event?.id ?? ''}
            onValueChange={(id) => {
              setEventId(id);
              const target = wsEvents.find((e) => e.id === id);
              if (target?.sessions[0]) setEnrollSessionId(target.sessions[0].id);
            }}
            options={wsEvents.map((e) => ({ value: e.id, label: e.title }))}
            className="w-72"
          />
        }
      >
        {conflicts.length > 0 ? (
          <div className="rounded-xl p-3.5 bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 space-y-1.5 text-[12.5px] text-rose-700 dark:text-rose-300">
            <p className="font-bold inline-flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              {toPersianDigits(conflicts.length)} تداخل زمان‌بندی شناسایی شد:
            </p>
            {conflicts.map((c, idx) => (
              <p key={idx}>• {c.detailFa}</p>
            ))}
          </div>
        ) : (
          <div className="rounded-xl p-3 bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/50 text-[12.5px] text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            هیچ تداخل سالن یا سخنرانی میان {toPersianDigits(eventSessions.length)} نشست این رویداد وجود ندارد.
          </div>
        )}
      </OceanPanel>

      {/* Independent Session Enrollment, Capacity/Waitlist & Guarded Check-In */}
      {event && (
        <OceanPanel
          title="ثبت‌نام مستقل نشست‌ها (ظرفیت و صف انتظار جداگانه) و Check-In با گارد تکراری"
          subtitle="فقط شرکت‌کنندگان با ثبت‌نام رویداد «تأییدشده» مجاز به انتخاب نشست هستند؛ تکمیل ظرفیت نشست به‌صورت خودکار وارد صف انتظار نشست می‌شود."
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4 items-end">
            <div className="md:col-span-5">
              <OceanField label="انتخاب نشست">
                <OceanSelect
                  value={enrollSessionId || eventSessions[0]?.id || ''}
                  onValueChange={setEnrollSessionId}
                  options={eventSessions.map((s) => ({
                    value: s.id,
                    label: `${s.title} (ظرفیت ${toPersianDigits(s.capacity)})`,
                  }))}
                />
              </OceanField>
            </div>
            <div className="md:col-span-4">
              <OceanField label="شرکت‌کننده">
                <OceanSelect
                  value={enrollPartId}
                  onValueChange={setEnrollPartId}
                  options={repo.participants.map((p) => ({ value: p.id, label: p.fullName }))}
                />
              </OceanField>
            </div>
            <div className="md:col-span-3 flex gap-2">
              <OceanButton
                variant="primary"
                className="flex-1"
                icon={<Users className="w-3.5 h-3.5" />}
                onClick={() =>
                  v2.enrollParticipantInSession(event.id, enrollSessionId || eventSessions[0]?.id || '', enrollPartId)
                }
              >
                ثبت‌نام نشست
              </OceanButton>
              <OceanButton
                variant="secondary"
                onClick={() =>
                  v2.guardedEventCheckIn(event.id, enrollSessionId || eventSessions[0]?.id || null, enrollPartId, 'checked_in')
                }
              >
                Check-In
              </OceanButton>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {eventSessions.map((sess) => {
              const sessEnrs = enrollments.filter((e) => e.sessionId === sess.id);
              const occupied = sessEnrs.filter((e) => e.status === 'enrolled' || e.status === 'attended').length;
              const waitlisted = sessEnrs.filter((e) => e.status === 'waitlisted').length;
              const ext = eventSessionExts.find((e) => e.sessionId === sess.id);
              const venue = v2.wsVenues.find((vn) => vn.id === ext?.venueId);
              return (
                <div key={sess.id} className="rounded-xl p-3.5 border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-elevated)] space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[13.5px] font-bold text-[var(--ocean-ink)]">{sess.title}</p>
                      <p className="text-[11.5px] text-[var(--ocean-ink-muted)] mt-0.5">
                        {sess.startAt} تا {sess.endAt} • سالن: {venue?.name ?? sess.location}
                      </p>
                    </div>
                    <OceanStatusBadge
                      tone={occupied >= sess.capacity ? 'warning' : 'info'}
                      label={`${toPersianDigits(occupied)} / ${toPersianDigits(sess.capacity)}`}
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {sessEnrs.map((enr) => {
                      const p = repo.participants.find((pt) => pt.id === enr.participantId);
                      return (
                        <OceanStatusBadge
                          key={enr.id}
                          tone={enr.status === 'attended' ? 'success' : enr.status === 'waitlisted' ? 'warning' : 'neutral'}
                          label={`${p?.fullName ?? enr.participantId} (${enr.status})`}
                        />
                      );
                    })}
                    {waitlisted > 0 && (
                      <OceanStatusBadge tone="amber" label={`صف انتظار: ${toPersianDigits(waitlisted)}`} />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>
      )}

      {/* Venues & Speakers Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <OceanPanel title="فهرست سالن‌ها و فضاهای برگزاری (Venues)" subtitle="مدیریت مکان‌های فیزیکی، آنلاین و ترکیبی فضای کاری.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3">
            <OceanInput value={venueName} onChange={(e) => setVenueName(e.target.value)} placeholder="نام سالن / فضا..." />
            <OceanSelect
              value={venueType}
              onValueChange={(v) => setVenueType(v as EventVenue['venueType'])}
              options={[
                { value: 'physical', label: 'حضوری (فیزیکی)' },
                { value: 'virtual', label: 'آنلاین (مجازی)' },
                { value: 'hybrid', label: 'ترکیبی (Hybrid)' },
              ]}
            />
            <OceanInput value={venueRoom} onChange={(e) => setVenueRoom(e.target.value)} placeholder="نشانی یا شماره اتاق..." />
            <div className="flex gap-2">
              <OceanInput type="number" value={venueCapacity} onChange={(e) => setVenueCapacity(e.target.value)} placeholder="ظرفیت" />
              <OceanButton
                variant="secondary"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => {
                  if (!venueName.trim()) return;
                  v2.addEventVenue({
                    name: venueName.trim(),
                    venueType,
                    addressOrRoom: venueRoom.trim() || 'مرکز برگزاری',
                    capacity: Math.max(1, Number(venueCapacity) || 20),
                    facilities: ['سیستم صوتی'],
                  });
                  setVenueName('');
                  setVenueRoom('');
                }}
              >
                ثبت
              </OceanButton>
            </div>
          </div>
          <div className="space-y-2">
            {v2.wsVenues.map((vn) => (
              <div key={vn.id} className="rounded-xl p-2.5 border border-[var(--ocean-border-subtle)] flex items-center justify-between text-[12.5px]">
                <div>
                  <p className="font-semibold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[var(--ocean-primary)]" />
                    {vn.name}
                  </p>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">{vn.addressOrRoom}</p>
                </div>
                <OceanStatusBadge tone="neutral" label={`ظرفیت ${toPersianDigits(vn.capacity)}`} />
              </div>
            ))}
          </div>
        </OceanPanel>

        <OceanPanel title="بانک سخنرانان و مدرسان (Speakers)" subtitle="نمایه تخصصی ارائه‌دهندگان برای تخصیص به نشست‌ها و بررسی تداخل.">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
            <OceanInput value={speakerName} onChange={(e) => setSpeakerName(e.target.value)} placeholder="نام سخنران..." />
            <OceanInput value={speakerRole} onChange={(e) => setSpeakerRole(e.target.value)} placeholder="سمت / عنوان..." />
            <div className="flex gap-2">
              <OceanInput value={speakerOrg} onChange={(e) => setSpeakerOrg(e.target.value)} placeholder="سازمان..." />
              <OceanButton
                variant="secondary"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => {
                  if (!speakerName.trim()) return;
                  v2.addEventSpeaker({
                    fullName: speakerName.trim(),
                    roleTitle: speakerRole.trim() || 'سخنران مدعو',
                    organization: speakerOrg.trim() || 'مستقل',
                    bio: 'سخنران ثبت‌شده در بانک رویدادها',
                    expertiseTags: [],
                  });
                  setSpeakerName('');
                  setSpeakerRole('');
                  setSpeakerOrg('');
                }}
              >
                ثبت
              </OceanButton>
            </div>
          </div>
          <div className="space-y-2">
            {v2.wsSpeakers.map((sp) => (
              <div key={sp.id} className="rounded-xl p-2.5 border border-[var(--ocean-border-subtle)] flex items-center justify-between text-[12.5px]">
                <div>
                  <p className="font-semibold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
                    <Mic2 className="w-3.5 h-3.5 text-[var(--ocean-primary)]" />
                    {sp.fullName}
                  </p>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                    {sp.roleTitle} — {sp.organization}
                  </p>
                </div>
                <OceanStatusBadge tone="info" label={`${toPersianDigits(sp.expertiseTags.length)} تخصص`} />
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>

      {/* Announcements & Operational Resources */}
      {event && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <OceanPanel title="اطلاعیه‌های داخلی رویداد (شبیه‌سازی محلی)">
            <div className="space-y-2.5 mb-3">
              <OceanInput value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="عنوان اطلاعیه..." />
              <OceanTextarea rows={2} value={annBody} onChange={(e) => setAnnBody(e.target.value)} placeholder="متن اطلاعیه برای شرکت‌کنندگان..." />
              <OceanButton
                size="sm"
                variant="secondary"
                icon={<Megaphone className="w-3.5 h-3.5" />}
                onClick={() => {
                  if (!annTitle.trim() || !annBody.trim()) return;
                  v2.postEventAnnouncement({
                    eventId: event.id,
                    title: annTitle.trim(),
                    body: annBody.trim(),
                    audienceScope: 'approved_only',
                  });
                  setAnnTitle('');
                  setAnnBody('');
                }}
              >
                ثبت اطلاعیه رویداد
              </OceanButton>
            </div>
            <div className="space-y-2">
              {announcements.map((a) => (
                <div key={a.id} className="rounded-xl p-3 border border-[var(--ocean-border-subtle)] text-[12.5px]">
                  <p className="font-bold text-[var(--ocean-ink)]">{a.title}</p>
                  <p className="text-[var(--ocean-ink-secondary)] mt-1">{a.body}</p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-1">{a.createdByName} • {a.createdAt}</p>
                </div>
              ))}
            </div>
          </OceanPanel>

          <OceanPanel title="چک‌لیست تدارکات و نیازمندی‌های اجرایی">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
              <OceanInput value={resTitle} onChange={(e) => setResTitle(e.target.value)} placeholder="عنوان نیاز (میکروفون، پذیرایی...)" />
              <OceanSelect
                value={resCategory}
                onValueChange={(v) => setResCategory(v as EventResourceRequirement['category'])}
                options={[
                  { value: 'av_equipment', label: 'تجهیزات صوتی و تصویر' },
                  { value: 'catering', label: 'پذیرایی' },
                  { value: 'staffing', label: 'نیروی اجرایی' },
                  { value: 'printing', label: 'چاپ و اقلام هویتی' },
                  { value: 'venue_setup', label: 'چیدمان سالن' },
                ]}
              />
              <div className="flex gap-2">
                <OceanInput type="number" value={resQty} onChange={(e) => setResQty(e.target.value)} placeholder="تعداد" />
                <OceanButton
                  size="sm"
                  variant="secondary"
                  icon={<ClipboardList className="w-3.5 h-3.5" />}
                  onClick={() => {
                    if (!resTitle.trim()) return;
                    v2.addEventResource({
                      eventId: event.id,
                      sessionId: null,
                      title: resTitle.trim(),
                      category: resCategory,
                      quantity: Math.max(1, Number(resQty) || 1),
                      status: 'planned',
                      ownerName: 'تیم اجرایی',
                    });
                    setResTitle('');
                  }}
                >
                  افزودن
                </OceanButton>
              </div>
            </div>
            <div className="space-y-2">
              {resources.map((r) => (
                <div key={r.id} className="rounded-xl p-2.5 border border-[var(--ocean-border-subtle)] flex items-center justify-between text-[12.5px]">
                  <span>{r.title} (×{toPersianDigits(r.quantity)})</span>
                  <OceanStatusBadge tone={r.status === 'ready' ? 'success' : 'info'} label={r.status} />
                </div>
              ))}
            </div>
          </OceanPanel>
        </div>
      )}
    </div>
  );
};
