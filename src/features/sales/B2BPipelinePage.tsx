import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CalendarClock,
  CheckCircle2,
  Kanban,
  MapPin,
  MessageSquarePlus,
  Phone,
  Plus,
  Search,
  Table2,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { formatPersianNumber, formatToman, parseIntegerInput } from '../../domain/formatters';
import { addJalaliDays, CURRENT_JALALI_TODAY } from '../../domain/jalali';
import {
  B2B_PIPELINE_STAGES,
  computePipelineMetrics,
} from '../../domain/salesWorkflowEngine';
import type { B2BPipelineLead, B2BPipelineStage } from '../../domain/types';
import { useAdminStore } from '../../services/store';

const STAGE_ORDER: B2BPipelineStage[] = [
  'initial_contact',
  'catalog_sent',
  'sample_sent',
  'first_wholesale_order',
];

const STORE_TYPES: B2BPipelineLead['storeType'][] = [
  'کتاب‌فروشی',
  'فروشگاه اسباب‌بازی',
  'مهدکودک / خانه بازی',
  'فروشگاه هدیه و تحریر',
];

export function B2BPipelinePage() {
  const navigate = useNavigate();
  const {
    b2bLeads,
    staffUsers,
    priceLists,
    createB2BLead,
    moveB2BLeadStage,
    addB2BLeadNote,
    convertB2BLeadToPartner,
  } = useAdminStore();

  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [searchQuery, setSearchQuery] = useState('');
  const [repFilter, setRepFilter] = useState<string>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);

  // Create lead form state
  const [storeName, setStoreName] = useState('');
  const [storeType, setStoreType] = useState<B2BPipelineLead['storeType']>('کتاب‌فروشی');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('تهران');
  const [estimatedMonthly, setEstimatedMonthly] = useState<number>(25_000_000);
  const [assignedRepId, setAssignedRepId] = useState(staffUsers[0]?.id ?? 'staff-1');
  const [nextFollowUp, setNextFollowUp] = useState(addJalaliDays(CURRENT_JALALI_TODAY, 3));
  const [priceListInterest, setPriceListInterest] = useState('همکار سطح نقره‌ای');
  const [initialNote, setInitialNote] = useState('');

  // Note log form state inside detail modal
  const [newNoteText, setNewNoteText] = useState('');
  const [newFollowUpDate, setNewFollowUpDate] = useState(addJalaliDays(CURRENT_JALALI_TODAY, 3));

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return b2bLeads.filter((l) => {
      if (repFilter !== 'all' && l.assignedRepId !== repFilter) return false;
      if (!q) return true;
      return (
        l.storeName.toLowerCase().includes(q) ||
        l.city.toLowerCase().includes(q) ||
        l.contactPerson.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
      );
    });
  }, [b2bLeads, repFilter, searchQuery]);

  const metrics = useMemo(() => computePipelineMetrics(filteredLeads), [filteredLeads]);

  const selectedLead = useMemo(
    () => (selectedLeadId ? b2bLeads.find((l) => l.id === selectedLeadId) ?? null : null),
    [selectedLeadId, b2bLeads]
  );

  const handleCreateLead = () => {
    if (!storeName.trim() || !contactPerson.trim()) return;
    createB2BLead({
      storeName,
      storeType,
      contactPerson,
      phone: phone || '۰۹۱۲۰۰۰۰۰۰۰',
      city: city || 'تهران',
      estimatedMonthlyOrderToman: estimatedMonthly,
      assignedRepId,
      nextFollowUpJalali: nextFollowUp,
      priceListInterest,
      initialNote,
    });
    setCreateOpen(false);
    setStoreName('');
    setContactPerson('');
    setPhone('');
    setInitialNote('');
  };

  const handleAdvanceStage = (lead: B2BPipelineLead) => {
    const idx = STAGE_ORDER.indexOf(lead.stage);
    if (idx < 0 || idx >= STAGE_ORDER.length - 1) return;
    moveB2BLeadStage(lead.id, STAGE_ORDER[idx + 1]);
  };

  const handleAddNote = () => {
    if (!selectedLead || !newNoteText.trim()) return;
    addB2BLeadNote(selectedLead.id, newNoteText, newFollowUpDate);
    setNewNoteText('');
  };

  const handleConvertPartner = (lead: B2BPipelineLead, openNewProforma = false) => {
    const res = convertB2BLeadToPartner(lead.id);
    if (res.ok && res.party && openNewProforma) {
      navigate('/sales/invoices/new');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="قیف فروش و پیگیری مذاکرات همکاران عمده (B2B Pipeline)"
        subtitle="پایش فروشگاه‌های کتاب، اسباب‌بازی و خانه‌های بازی از تماس اولیه تا ارسال نمونه و ثبت اولین سفارش عمده."
        icon={<TrendingUp className="w-5 h-5" />}
        eyebrow="توسعه فروش عمده و همکاران"
        meta={<span>{formatPersianNumber(filteredLeads.length)} سرنخ ثبت‌شده</span>}
        actions={
          <Button
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setCreateOpen(true)}
          >
            ثبت سرنخ همکار جدید
          </Button>
        }
      />

      {/* 4-Column Funnel KPI Strip */}
      <section
        aria-label="شاخص‌های قیف فروش همکاران"
        className="woodsy-card overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--tadbir-border-subtle)]"
      >
        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">در آستانه تبدیل (مرحله نمونه)</p>
          <p className="text-[21px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-1.5">
            {formatPersianNumber(metrics.nearConversionCount)} فروشگاه
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
            پتانسیل ماهانه: {formatToman(metrics.nearConversionVolume)}
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">ارزش کل پتانسیل قیف (ماهانه)</p>
          <p className="text-[21px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1.5">
            {formatToman(metrics.totalEstimatedMonthlyVolume)}
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
            در {formatPersianNumber(metrics.activeProspects)} مذاکره فعال باز
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">تبدیل‌شده به همکار فعال</p>
          <p className="text-[21px] font-bold text-[var(--tadbir-success-fg)] tabular-nums mt-1.5">
            {formatPersianNumber(metrics.convertedCount)} فروشگاه
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
            نرخ تبدیل کل قیف: {formatPersianNumber(metrics.conversionRatePercent)}٪
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">مراحل در حال پیگیری</p>
          <p className="text-[13px] font-medium text-[var(--tadbir-text-primary)] tabular-nums mt-2 space-x-2 space-x-reverse">
            <span>تماس: {formatPersianNumber(metrics.countsByStage.initial_contact)}</span>
            <span className="text-[var(--tadbir-text-disabled)]">·</span>
            <span>کاتالوگ: {formatPersianNumber(metrics.countsByStage.catalog_sent)}</span>
            <span className="text-[var(--tadbir-text-disabled)]">·</span>
            <span>نمونه: {formatPersianNumber(metrics.countsByStage.sample_sent)}</span>
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">
            اولویت پیگیری تیم با مرحله ارسال نمونه است
          </p>
        </div>
      </section>

      {/* Toolbar: Search + Rep Filter + View Toggle */}
      <div className="woodsy-card p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-[var(--tadbir-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو بر اساس نام فروشگاه، شهر یا رابط..."
              className="w-full h-9 pr-9 pl-3 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-control-border)] text-[13px] text-[var(--tadbir-text-primary)] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>
          <div className="w-48">
            <CustomSelect
              size="sm"
              value={repFilter}
              onChange={setRepFilter}
              ariaLabel="فیلتر کارشناس فروش"
              options={[
                { value: 'all', label: 'همه کارشناسان فروش' },
                ...staffUsers.map((u) => ({ value: u.id, label: u.fullName })),
              ]}
            />
          </div>
        </div>

        <AnimatedTabs
          layoutId="b2b-pipeline-view-mode"
          size="sm"
          activeId={viewMode}
          onChange={(v) => setViewMode(v as 'kanban' | 'table')}
          tabs={[
            { id: 'kanban', label: 'نمای کانبان قیف', icon: <Kanban className="w-3.5 h-3.5" /> },
            { id: 'table', label: 'نمای جدول', icon: <Table2 className="w-3.5 h-3.5" /> },
          ]}
        />
      </div>

      {/* KANBAN PIPELINE VIEW */}
      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {B2B_PIPELINE_STAGES.map((stage, stageIdx) => {
            const stageLeads = filteredLeads.filter((l) => l.stage === stage.id);
            const stageVolume = metrics.volumeByStage[stage.id];
            const isNearWin = stage.id === 'sample_sent';
            const isWon = stage.id === 'first_wholesale_order';

            return (
              <div
                key={stage.id}
                className="bg-[#F8FAFD] border border-[var(--tadbir-border-subtle)] rounded-2xl flex flex-col min-h-[380px]"
              >
                <div className="px-4 py-3.5 border-b border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface)] rounded-t-2xl">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg text-[11.5px] font-bold tabular-nums flex items-center justify-center shrink-0 ${
                          isWon
                            ? 'bg-[#EAF6F0] text-[var(--tadbir-success-fg)]'
                            : isNearWin
                              ? 'bg-[#E8EFFA] text-[var(--tadbir-primary-text)]'
                              : 'bg-[var(--tadbir-glass-subtle)] text-[var(--tadbir-text-secondary)]'
                        }`}
                      >
                        {formatPersianNumber(stageIdx + 1)}
                      </span>
                      <h3 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)] truncate">
                        {stage.label}
                      </h3>
                    </div>
                    <span className="text-[12px] font-semibold text-[var(--tadbir-primary-text)] tabular-nums shrink-0">
                      {formatPersianNumber(stageLeads.length)}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
                    برآورد ماهانه: {formatToman(stageVolume)}
                  </p>
                </div>

                <div className="p-3 space-y-3 flex-1">
                  {stageLeads.length === 0 ? (
                    <div className="py-10 px-3 text-center text-[12px] text-[var(--tadbir-text-muted)] border border-dashed border-[var(--tadbir-control-border)] rounded-xl">
                      سرنخی در این مرحله قرار ندارد
                    </div>
                  ) : (
                    stageLeads.map((lead) => (
                      <article
                        key={lead.id}
                        className="bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-border-subtle)] hover:border-[#C4CEDF] rounded-xl p-3.5 space-y-2.5 transition-all shadow-[0_1px_2px_rgba(23,31,46,0.03)]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLeadId(lead.id);
                              setNewFollowUpDate(lead.nextFollowUpJalali);
                            }}
                            className="text-right min-w-0 cursor-pointer group"
                          >
                            <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)] group-hover:text-[var(--tadbir-primary-text)] leading-snug">
                              {lead.storeName}
                            </p>
                            <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-0.5 flex items-center gap-1.5">
                              <span>{lead.storeType}</span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-0.5">
                                <MapPin className="w-3 h-3" />
                                {lead.city}
                              </span>
                            </p>
                          </button>
                          <span className="font-mono text-[10.5px] text-[var(--tadbir-text-muted)] shrink-0" dir="ltr">
                            {lead.code}
                          </span>
                        </div>

                        <div className="text-[12px] text-[var(--tadbir-text-secondary)] space-y-1 pt-1 border-t border-[#F1F4F9]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[var(--tadbir-text-muted)]">رابط:</span>
                            <span className="font-medium text-[var(--tadbir-text-primary)] truncate">
                              {lead.contactPerson}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 tabular-nums">
                            <span className="text-[var(--tadbir-text-muted)]">تخمین ماهانه:</span>
                            <span className="font-semibold text-[var(--tadbir-primary-text)]">
                              {formatToman(lead.estimatedMonthlyOrderToman)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 tabular-nums">
                            <span className="text-[var(--tadbir-text-muted)] inline-flex items-center gap-1">
                              <CalendarClock className="w-3 h-3" />
                              پیگیری بعدی:
                            </span>
                            <span className="font-medium text-[var(--tadbir-warning-fg)]">
                              {lead.nextFollowUpJalali}
                            </span>
                          </div>
                        </div>

                        {lead.sampleItemsSummary && (
                          <p className="text-[11.5px] text-[var(--tadbir-primary-text)] bg-[#F5F8FD] border border-[#E1E8F6] rounded-lg px-2.5 py-1.5 leading-relaxed">
                            نمونه ارسالی: {lead.sampleItemsSummary}
                          </p>
                        )}

                        <div className="pt-2 border-t border-[#F1F4F9] flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLeadId(lead.id);
                              setNewFollowUpDate(lead.nextFollowUpJalali);
                            }}
                            className="text-[11.5px] font-medium text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-primary-text)] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <MessageSquarePlus className="w-3.5 h-3.5" />
                            <span>جزئیات ({formatPersianNumber(lead.notes.length)})</span>
                          </button>

                          {lead.stage !== 'first_wholesale_order' ? (
                            <Button
                              variant="subtle"
                              size="sm"
                              onClick={() => handleAdvanceStage(lead)}
                              icon={<ArrowLeft className="w-3 h-3" />}
                            >
                              مرحله بعد
                            </Button>
                          ) : lead.convertedPartyId ? (
                            <StatusText tone="success" label="همکار فعال" />
                          ) : (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleConvertPartner(lead)}
                              icon={<UserCheck className="w-3.5 h-3.5" />}
                            >
                              ثبت همکار
                            </Button>
                          )}
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : filteredLeads.length === 0 ? (
        <div className="woodsy-card">
          <EmptyState
            icon={<Building2 className="w-6 h-6" />}
            title="سرنخی یافت نشد"
            description="فیلتر جستجو را تغییر دهید یا اولین فروشگاه بالقوه جدید را ثبت کنید."
          />
        </div>
      ) : (
        /* TABLE VIEW */
        <section className="woodsy-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-secondary)]">
                <tr>
                  <th className="py-3 px-4 text-right font-medium">فروشگاه و نوع</th>
                  <th className="py-3 px-4 text-right font-medium">رابط و شهر</th>
                  <th className="py-3 px-4 text-right font-medium">مرحله فعلی</th>
                  <th className="py-3 px-4 text-left font-medium">تخمین سفارش ماهانه</th>
                  <th className="py-3 px-4 text-right font-medium">پیگیری بعدی</th>
                  <th className="py-3 px-4 text-left font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
                {filteredLeads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-[var(--tadbir-surface-hover)] transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[var(--tadbir-text-primary)]">{lead.storeName}</p>
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                        {lead.storeType} · <span className="font-mono">{lead.code}</span>
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-[var(--tadbir-text-primary)]">{lead.contactPerson}</p>
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                        {lead.city} · {lead.phone}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <div className="w-48">
                        <CustomSelect
                          size="sm"
                          value={lead.stage}
                          onChange={(val) => moveB2BLeadStage(lead.id, val as B2BPipelineStage)}
                          options={B2B_PIPELINE_STAGES.map((s) => ({
                            value: s.id,
                            label: s.label,
                          }))}
                        />
                      </div>
                    </td>
                    <td className="py-3 px-4 text-left tabular-nums font-semibold text-[var(--tadbir-primary-text)] whitespace-nowrap">
                      {formatToman(lead.estimatedMonthlyOrderToman)}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-[var(--tadbir-text-secondary)] whitespace-nowrap">
                      {lead.nextFollowUpJalali}
                    </td>
                    <td className="py-3 px-4 text-left whitespace-nowrap">
                      <Button
                        variant="subtle"
                        size="sm"
                        onClick={() => {
                          setSelectedLeadId(lead.id);
                          setNewFollowUpDate(lead.nextFollowUpJalali);
                        }}
                      >
                        پرونده مذاکره
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Create New B2B Lead Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ثبت سرنخ همکار عمده جدید"
        subtitle="فروشگاه کتاب، اسباب‌بازی یا مهدکودک جدید را وارد قیف مذاکرات فروش عمده کنید."
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              انصراف
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!storeName.trim() || !contactPerson.trim()}
              onClick={handleCreateLead}
            >
              ثبت در مرحله تماس اولیه
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">نام فروشگاه / مرکز</label>
              <input
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="مثلاً: شهر کتاب کودک اندیشه"
                className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">نوع کسب‌وکار</label>
              <CustomSelect
                value={storeType}
                onChange={(v) => setStoreType(v as B2BPipelineLead['storeType'])}
                options={STORE_TYPES.map((t) => ({ value: t, label: t }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">نام فرد رابط / مدیر</label>
              <input
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="نام و نام خانوادگی"
                className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">شماره تماس</label>
              <input
                type="text"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0912..."
                className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] text-left focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">شهر</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">
                برآورد خرید ماهانه (تومان)
              </label>
              <input
                type="text"
                dir="ltr"
                value={estimatedMonthly > 0 ? formatPersianNumber(estimatedMonthly) : ''}
                onChange={(e) => setEstimatedMonthly(parseIntegerInput(e.target.value))}
                className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] text-left tabular-nums focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">تاریخ پیگیری بعدی</label>
              <JalaliDatePicker value={nextFollowUp} onChange={setNextFollowUp} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">کارشناس مسئول</label>
              <CustomSelect
                value={assignedRepId}
                onChange={setAssignedRepId}
                options={staffUsers.map((u) => ({ value: u.id, label: u.fullName }))}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">سطح قیمت موردنظر</label>
              <CustomSelect
                value={priceListInterest}
                onChange={setPriceListInterest}
                options={priceLists
                  .filter((p) => p.channel === 'wholesale')
                  .map((p) => ({ value: p.name, label: p.name }))}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">خلاصه تماس اولیه</label>
            <textarea
              rows={2}
              value={initialNote}
              onChange={(e) => setInitialNote(e.target.value)}
              placeholder="نیازسنجی اولیه، محصولات موردعلاقه و نحوه آشنایی..."
              className="w-full rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] p-3 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>
        </div>
      </Modal>

      {/* Lead Detail & Negotiation History Modal */}
      <Modal
        open={Boolean(selectedLead)}
        onClose={() => setSelectedLeadId(null)}
        title={selectedLead ? `پرونده مذاکره: ${selectedLead.storeName}` : ''}
        subtitle={
          selectedLead
            ? `${selectedLead.storeType} · ${selectedLead.city} · کد ${selectedLead.code}`
            : ''
        }
        size="lg"
        footer={
          selectedLead ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {!selectedLead.convertedPartyId ? (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<CheckCircle2 className="w-4 h-4" />}
                    onClick={() => handleConvertPartner(selectedLead, true)}
                  >
                    تبدیل به همکار فعال و صدور پیش‌فاکتور
                  </Button>
                ) : (
                  <Button
                    variant="subtle"
                    size="sm"
                    onClick={() => navigate(`/parties/${selectedLead.convertedPartyId}`)}
                  >
                    مشاهده پروفایل همکار
                  </Button>
                )}
              </div>
              <Button variant="secondary" size="sm" onClick={() => setSelectedLeadId(null)}>
                بستن
              </Button>
            </div>
          ) : null
        }
      >
        {selectedLead && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F8FAFD] border border-[var(--tadbir-border-subtle)] rounded-xl p-3.5 text-[12.5px]">
              <div>
                <span className="text-[var(--tadbir-text-muted)] block">رابط و شماره تماس</span>
                <strong className="text-[var(--tadbir-text-primary)] mt-0.5 block">{selectedLead.contactPerson}</strong>
                <span className="text-[var(--tadbir-text-secondary)] tabular-nums inline-flex items-center gap-1 mt-0.5">
                  <Phone className="w-3 h-3" />
                  {selectedLead.phone}
                </span>
              </div>
              <div>
                <span className="text-[var(--tadbir-text-muted)] block">تخمین خرید ماهانه</span>
                <strong className="text-[var(--tadbir-primary-text)] text-[14px] tabular-nums mt-0.5 block">
                  {formatToman(selectedLead.estimatedMonthlyOrderToman)}
                </strong>
                <span className="text-[var(--tadbir-text-secondary)] text-[11.5px]">
                  تعرفه: {selectedLead.priceListInterest || 'همکار نقره‌ای'}
                </span>
              </div>
              <div>
                <span className="text-[var(--tadbir-text-muted)] block mb-1">تغییر مرحله در قیف</span>
                <CustomSelect
                  size="sm"
                  value={selectedLead.stage}
                  onChange={(v) => moveB2BLeadStage(selectedLead.id, v as B2BPipelineStage)}
                  options={B2B_PIPELINE_STAGES.map((s) => ({ value: s.id, label: s.label }))}
                />
              </div>
            </div>

            {/* Add Negotiation Note */}
            <div className="space-y-2.5 border border-[var(--tadbir-border-subtle)] rounded-xl p-3.5">
              <p className="text-[12.5px] font-semibold text-[var(--tadbir-text-primary)]">ثبت گزارش مذاکره جدید</p>
              <textarea
                rows={2}
                value={newNoteText}
                onChange={(e) => setNewNoteText(e.target.value)}
                placeholder="نتیجه تماس، بازخورد نسبت به نمونه چوب راش یا جزئیات درخواست پیش‌فاکتور..."
                className="w-full rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] p-2.5 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-[var(--tadbir-text-secondary)]">موعد پیگیری بعدی:</span>
                  <div className="w-36">
                    <JalaliDatePicker
                      size="sm"
                      value={newFollowUpDate}
                      onChange={setNewFollowUpDate}
                    />
                  </div>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!newNoteText.trim()}
                  onClick={handleAddNote}
                >
                  ثبت گزارش
                </Button>
              </div>
            </div>

            {/* Notes Timeline */}
            <div className="space-y-2">
              <p className="text-[12.5px] font-semibold text-[var(--tadbir-text-primary)]">
                تاریخچه مذاکرات ({formatPersianNumber(selectedLead.notes.length)})
              </p>
              {selectedLead.notes.length === 0 ? (
                <p className="text-[12.5px] text-[var(--tadbir-text-muted)] py-3">هنوز گزارشی ثبت نشده است.</p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {selectedLead.notes.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl bg-[#F8FAFD] border border-[var(--tadbir-border-subtle)] p-3 text-[12.5px]"
                    >
                      <div className="flex items-center justify-between text-[11.5px] text-[var(--tadbir-text-muted)] mb-1">
                        <strong className="text-[var(--tadbir-text-primary)]">{n.author}</strong>
                        <span className="tabular-nums">{n.dateJalali}</span>
                      </div>
                      <p className="text-[var(--tadbir-text-secondary)] leading-relaxed">{n.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
