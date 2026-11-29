import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpLeft,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  CreditCard,
  FlaskConical,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  List,
  Plus,
  Search,
  ShieldAlert,
  User,
  Users,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import type { BillingOwnerType, Workspace } from '../../core/types';
import { toPersianDigits } from '../../core/logic/platformRules';
import {
  buildOwnerFilterOptions,
  canAccessOwnerBilling,
  computeStrictOwnerUsage,
  filterAndSearchWorkspaces,
  filterOwnerOptions,
} from '../../core/dashboard/workspaceHomeModel';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';

export function WorkspaceHubPage() {
  const navigate = useNavigate();
  const {
    user,
    organizations,
    workspaces,
    subscriptions,
    plans,
    strictActiveWorkspace,
    isBackendConnected,
    setActiveWorkspaceId,
    createWorkspace,
    createOrganization,
    changeOwnerSubscriptionPlan,
  } = useTadbir();

  // Directory & Owner Filter State
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [ownerDropdownOpen, setOwnerDropdownOpen] = useState(false);
  const [ownerSearchQuery, setOwnerSearchQuery] = useState('');
  const [wsSearchQuery, setWsSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'read_only_over_quota'>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');
  const [devSimulatorOpen, setDevSimulatorOpen] = useState(false);

  const ownerDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ownerDropdownOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (ownerDropdownRef.current && !ownerDropdownRef.current.contains(e.target as Node)) {
        setOwnerDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOwnerDropdownOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [ownerDropdownOpen]);

  // Create Workspace Modal State
  const [createWsOpen, setCreateWsOpen] = useState(false);
  const [wsName, setWsName] = useState('');
  const [wsDesc, setWsDesc] = useState('');
  const [wsOwnerChoice, setWsOwnerChoice] = useState<string>('personal');
  const [wsFormError, setWsFormError] = useState<string | null>(null);

  // Create Organization Modal State
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [orgDesc, setOrgDesc] = useState('');
  const [orgFormError, setOrgFormError] = useState<string | null>(null);

  // Scalable Owner Selector Options
  const ownerOptions = useMemo(
    () =>
      buildOwnerFilterOptions({
        user,
        organizations,
        workspaces,
        subscriptions,
      }),
    [user, organizations, workspaces, subscriptions]
  );

  const filteredOwnerOptions = useMemo(
    () => filterOwnerOptions(ownerOptions, ownerSearchQuery),
    [ownerOptions, ownerSearchQuery]
  );

  const selectedOwnerOption =
    ownerOptions.find((o) => o.value === ownerFilter) ?? ownerOptions[0];

  // Filtered Workspaces
  const visibleWorkspaces = useMemo(
    () =>
      filterAndSearchWorkspaces({
        workspaces,
        ownerFilter,
        searchQuery: wsSearchQuery,
        statusFilter,
      }),
    [workspaces, ownerFilter, wsSearchQuery, statusFilter]
  );

  // Current inspected owner context (selected owner or active workspace's owner)
  const inspectedOwner: { ownerType: BillingOwnerType; ownerId: string; ownerLabel: string } =
    useMemo(() => {
      if (ownerFilter === 'personal') {
        return {
          ownerType: 'personal',
          ownerId: user.id,
          ownerLabel: `حساب شخصی (${user.fullName})`,
        };
      }
      if (ownerFilter.startsWith('org:')) {
        const orgId = ownerFilter.slice(4);
        const matchedOrg = organizations.find((o) => o.id === orgId);
        return {
          ownerType: 'organization',
          ownerId: orgId,
          ownerLabel: matchedOrg?.name ?? 'سازمان انتخاب‌شده',
        };
      }
      if (strictActiveWorkspace) {
        return {
          ownerType: strictActiveWorkspace.ownerType,
          ownerId: strictActiveWorkspace.ownerId,
          ownerLabel:
            strictActiveWorkspace.ownerType === 'personal'
              ? `حساب شخصی (${user.fullName})`
              : strictActiveWorkspace.ownerName,
        };
      }
      return {
        ownerType: 'personal',
        ownerId: user.id,
        ownerLabel: `حساب شخصی (${user.fullName})`,
      };
    }, [ownerFilter, user, organizations, strictActiveWorkspace]);

  const ownerUsage = useMemo(
    () =>
      computeStrictOwnerUsage({
        ownerType: inspectedOwner.ownerType,
        ownerId: inspectedOwner.ownerId,
        workspaces,
        subscriptions,
        plans,
      }),
    [inspectedOwner, workspaces, subscriptions, plans]
  );

  const ownerBilling = useMemo(
    () =>
      canAccessOwnerBilling({
        ownerType: inspectedOwner.ownerType,
        ownerId: inspectedOwner.ownerId,
        user,
        organizations,
      }),
    [inspectedOwner, user, organizations]
  );

  // Modal quota & billing
  const modalOwnerTarget = useMemo(() => {
    if (wsOwnerChoice === 'personal') {
      return { ownerType: 'personal' as const, ownerId: user.id };
    }
    return {
      ownerType: 'organization' as const,
      ownerId: wsOwnerChoice.replace('org:', ''),
    };
  }, [wsOwnerChoice, user.id]);

  const modalOwnerUsage = useMemo(
    () =>
      computeStrictOwnerUsage({
        ownerType: modalOwnerTarget.ownerType,
        ownerId: modalOwnerTarget.ownerId,
        workspaces,
        subscriptions,
        plans,
      }),
    [modalOwnerTarget, workspaces, subscriptions, plans]
  );

  const modalOwnerBilling = useMemo(
    () =>
      canAccessOwnerBilling({
        ownerType: modalOwnerTarget.ownerType,
        ownerId: modalOwnerTarget.ownerId,
        user,
        organizations,
      }),
    [modalOwnerTarget, user, organizations]
  );

  const handleEnterWorkspace = (ws: Workspace) => {
    setActiveWorkspaceId(ws.id);
    navigate('/dashboard');
  };

  const handleOpenConsole = (ws: Workspace) => {
    setActiveWorkspaceId(ws.id);
    navigate(`/workspaces/${ws.id}`);
  };

  const openCreateWsModal = () => {
    if (ownerFilter.startsWith('org:')) {
      setWsOwnerChoice(ownerFilter);
    } else if (strictActiveWorkspace?.ownerType === 'organization') {
      setWsOwnerChoice(`org:${strictActiveWorkspace.ownerId}`);
    } else {
      setWsOwnerChoice('personal');
    }
    setWsName('');
    setWsDesc('');
    setWsFormError(null);
    setCreateWsOpen(true);
  };

  const handleCreateWs = (e: React.FormEvent) => {
    e.preventDefault();
    setWsFormError(null);
    const trimmed = wsName.trim();
    if (!trimmed) {
      setWsFormError('لطفاً نام فضای کاری را وارد کنید.');
      return;
    }
    if (!modalOwnerUsage.canCreateWorkspace) {
      setWsFormError(
        modalOwnerUsage.unavailableReasonFa ??
          'سقف فضاهای کاری این مالک تکمیل شده یا وضعیت اشتراک در عبور از سهمیه است.'
      );
      return;
    }

    const res = createWorkspace({
      name: trimmed,
      description: wsDesc.trim() || 'فضای کاری ایجادشده از مرکز حساب و فضاها',
      ownerType: modalOwnerTarget.ownerType,
      ownerId: modalOwnerTarget.ownerId,
    });
    if (!res.ok) {
      setWsFormError(res.message);
      return;
    }
    setCreateWsOpen(false);
    if (res.createdId) {
      setActiveWorkspaceId(res.createdId);
      navigate('/dashboard');
    }
  };

  const handleCreateOrg = (e: React.FormEvent) => {
    e.preventDefault();
    setOrgFormError(null);
    const trimmedName = orgName.trim();
    const trimmedSlug = orgSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
    if (!trimmedName || !trimmedSlug) {
      setOrgFormError('نام سازمان و شناسه یکتا (Slug) هر دو الزامی هستند.');
      return;
    }
    const res = createOrganization({
      name: trimmedName,
      slug: trimmedSlug,
      description: orgDesc.trim() || 'سازمان ثبت‌شده در تدبیر جامع',
    });
    if (!res.ok) {
      setOrgFormError(res.message);
      return;
    }
    setCreateOrgOpen(false);
    setOrgName('');
    setOrgSlug('');
    setOrgDesc('');
    if (res.createdId) {
      setOwnerFilter(`org:${res.createdId}`);
    }
  };

  const devPlansForOwner = useMemo(
    () =>
      plans.filter(
        (p) => p.targetOwner === inspectedOwner.ownerType && p.versionStatus === 'published'
      ),
    [plans, inspectedOwner.ownerType]
  );

  return (
    <div className="space-y-5 pb-10">
      {/* 1. Compact Header — Account & Workspace Center */}
      <header className="rounded-2xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="min-w-0 space-y-1">
          <p className="text-[12px] font-medium text-[var(--tadbir-text-muted)] flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>مدیریت حساب و فضاهای کاری</span>
            <span aria-hidden="true">·</span>
            <span>{user.fullName}</span>
            <span aria-hidden="true">·</span>
            <span>{toPersianDigits(workspaces.filter((w) => w.status !== 'archived').length)} فضای در دسترس</span>
          </p>
          <h1 className="text-[20px] sm:text-[22px] font-bold tracking-tight text-[var(--tadbir-text-primary)]">
            مرکز حساب و فضاها
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {strictActiveWorkspace && (
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl bg-[var(--tadbir-primary)] hover:bg-[var(--tadbir-primary-hover)] text-[var(--tadbir-text-on-primary)] text-[13px] font-semibold shadow-sm transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>ورود به خانه «{strictActiveWorkspace.name}»</span>
            </Link>
          )}
          <Button
            variant="secondary"
            icon={<Plus className="w-4 h-4" />}
            onClick={openCreateWsModal}
          >
            فضای کاری جدید
          </Button>
          <Button
            variant="ghost"
            icon={<Building2 className="w-4 h-4" />}
            onClick={() => {
              setOrgFormError(null);
              setCreateOrgOpen(true);
            }}
          >
            سازمان جدید
          </Button>
        </div>
      </header>

      {/* 2. Owner Context & Subscription Summary Strip (Truthful, No Hard-Coded Limits) */}
      <section
        aria-label="خلاصه مالک انتخاب‌شده و وضعیت اشتراک"
        className="rounded-2xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[var(--tadbir-text-muted)]">
              <span className="font-semibold text-[var(--tadbir-text-primary)] text-[14px]">
                {inspectedOwner.ownerLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {ownerUsage.subscriptionStatus === 'matched' && ownerUsage.subscription
                  ? `طرح ${ownerUsage.subscription.planName}`
                  : 'وضعیت اشتراک نامشخص'}
              </span>
              {ownerUsage.isOverQuota && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--tadbir-error-fg)]">
                    <ShieldAlert className="w-3.5 h-3.5 text-[var(--tadbir-error-icon)]" />
                    عبور از سهمیه (فقط‌خواندنی)
                  </span>
                </>
              )}
            </div>

            {ownerUsage.subscriptionStatus !== 'matched' || !ownerUsage.limits ? (
              <p className="text-[12.5px] text-[var(--tadbir-warning-fg)] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-[var(--tadbir-warning-icon)] shrink-0" />
                <span>{ownerUsage.unavailableReasonFa}</span>
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12.5px] text-[var(--tadbir-text-secondary)] tabular-nums">
                <span>
                  فضاها:{' '}
                  <strong className="text-[var(--tadbir-text-primary)]">
                    {toPersianDigits(ownerUsage.workspacesUsed)}
                  </strong>{' '}
                  از {toPersianDigits(ownerUsage.limits.workspaces)}
                </span>
                <span>
                  اعضا:{' '}
                  <strong className="text-[var(--tadbir-text-primary)]">
                    {toPersianDigits(ownerUsage.membersUsed)}
                  </strong>{' '}
                  از {toPersianDigits(ownerUsage.limits.members)}
                </span>
                <span>
                  پروژه‌های فعال:{' '}
                  <strong className="text-[var(--tadbir-text-primary)]">
                    {ownerUsage.activeProjectsUsed === null
                      ? 'نامشخص'
                      : toPersianDigits(ownerUsage.activeProjectsUsed)}
                  </strong>{' '}
                  از {toPersianDigits(ownerUsage.limits.activeProjects)}
                </span>
                <span>
                  ذخیره‌سازی:{' '}
                  <strong className="text-[var(--tadbir-text-primary)]">
                    {ownerUsage.storageUsedMb === null
                      ? 'نامشخص'
                      : `${toPersianDigits(ownerUsage.storageUsedMb)} مگابایت`}
                  </strong>{' '}
                  از {toPersianDigits(ownerUsage.limits.storageMb)} مگابایت
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {ownerBilling.canViewBilling && ownerBilling.billingPath ? (
              <>
                <Link
                  to={ownerBilling.billingPath}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[var(--tadbir-surface-subtle)] hover:bg-[var(--tadbir-surface-hover)] border border-[var(--tadbir-border)] text-[var(--tadbir-text-primary)] text-[12.5px] font-medium transition-colors"
                >
                  <CreditCard className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                  <span>اشتراک و سهمیه</span>
                </Link>
                {ownerBilling.plansPath && (
                  <Link
                    to={ownerBilling.plansPath}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[var(--tadbir-surface)] hover:bg-[var(--tadbir-surface-hover)] border border-[var(--tadbir-border)] text-[var(--tadbir-link)] text-[12.5px] font-semibold transition-colors"
                  >
                    <span>مقایسه و تغییر طرح</span>
                    <ArrowUpLeft className="w-3.5 h-3.5" />
                  </Link>
                )}
              </>
            ) : (
              <span className="text-[12px] text-[var(--tadbir-text-muted)]">
                {ownerBilling.deniedReasonFa}
              </span>
            )}
            {inspectedOwner.ownerType === 'organization' && (
              <Link
                to={`/organizations/${inspectedOwner.ownerId}`}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl text-[12.5px] font-medium text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] transition-colors"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>مدیریت سازمان</span>
              </Link>
            )}
            {inspectedOwner.ownerType === 'personal' && (
              <Link
                to="/personal"
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl text-[12.5px] font-medium text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] transition-colors"
              >
                <User className="w-3.5 h-3.5" />
                <span>حساب شخصی</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* 3. Scalable Workspace Directory Controls (Searchable Owner Selector + Search + View Toggle) */}
      <section aria-labelledby="hub-directory-heading" className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <h2 id="hub-directory-heading" className="sr-only">
              فهرست فضاهای کاری
            </h2>

            {/* Searchable Owner Selector (scales to 30+ organizations cleanly) */}
            <div ref={ownerDropdownRef} className="relative w-full sm:w-64">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={ownerDropdownOpen}
                aria-label="انتخاب مالک یا سازمان"
                onClick={() => setOwnerDropdownOpen((v) => !v)}
                className="w-full h-10 px-3.5 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] text-[13px] text-[var(--tadbir-text-primary)] flex items-center justify-between gap-2 hover:border-[var(--tadbir-primary-border)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
              >
                <span className="truncate font-medium">{selectedOwnerOption.label}</span>
                <span className="flex items-center gap-1.5 shrink-0 text-[11.5px] text-[var(--tadbir-text-muted)]">
                  <span className="tabular-nums">
                    {toPersianDigits(selectedOwnerOption.workspaceCount)}
                  </span>
                  <ChevronDown className="w-4 h-4" />
                </span>
              </button>

              {ownerDropdownOpen && (
                <div className="absolute right-0 mt-1.5 w-full sm:w-80 rounded-2xl bg-[var(--tadbir-surface-elevated)] border border-[var(--tadbir-border)] shadow-lg z-30 overflow-hidden">
                  <div className="p-2.5 border-b border-[var(--tadbir-border-subtle)]">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={ownerSearchQuery}
                        onChange={(e) => setOwnerSearchQuery(e.target.value)}
                        placeholder="جستجوی حساب یا سازمان..."
                        autoFocus
                        className="w-full h-9 pr-8 pl-3 rounded-lg bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border)] text-[12.5px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:border-[var(--tadbir-primary)] focus:outline-none"
                      />
                    </div>
                  </div>
                  <ul
                    role="listbox"
                    className="max-h-64 overflow-y-auto p-1.5 divide-y divide-[var(--tadbir-border-subtle)]"
                  >
                    {filteredOwnerOptions.length === 0 ? (
                      <li className="px-3 py-4 text-center text-[12px] text-[var(--tadbir-text-muted)]">
                        مالک یا سازمانی با این عبارت یافت نشد.
                      </li>
                    ) : (
                      filteredOwnerOptions.map((opt) => {
                        const isSelected = opt.value === ownerFilter;
                        return (
                          <li key={opt.value} role="option" aria-selected={isSelected}>
                            <button
                              type="button"
                              onClick={() => {
                                setOwnerFilter(opt.value);
                                setOwnerDropdownOpen(false);
                                setOwnerSearchQuery('');
                              }}
                              className={`w-full text-right px-3 py-2 rounded-xl flex items-center justify-between gap-2 transition-colors ${
                                isSelected
                                  ? 'bg-[var(--tadbir-surface-selected)] text-[var(--tadbir-primary-text)]'
                                  : 'hover:bg-[var(--tadbir-surface-hover)] text-[var(--tadbir-text-primary)]'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-[12.5px] font-semibold truncate">{opt.label}</p>
                                <p className="text-[11px] text-[var(--tadbir-text-muted)] truncate">
                                  {opt.subtitle}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                                  {toPersianDigits(opt.workspaceCount)} فضا
                                </span>
                                {isSelected && <Check className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />}
                              </div>
                            </button>
                          </li>
                        );
                      })
                    )}
                  </ul>
                </div>
              )}
            </div>

            {/* Workspace Search Input */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[var(--tadbir-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={wsSearchQuery}
                onChange={(e) => setWsSearchQuery(e.target.value)}
                placeholder="جستجوی فضای کاری بر اساس نام، مالک یا نقش..."
                aria-label="جستجوی فضاهای کاری"
                className="w-full h-10 pr-9 pl-3 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] text-[13px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:border-[var(--tadbir-primary)] focus:outline-none"
              />
            </div>

            {/* Status Filter */}
            <select
              aria-label="فیلتر وضعیت فضای کاری"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'active' | 'read_only_over_quota')
              }
              className="h-10 px-3 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] text-[12.5px] text-[var(--tadbir-text-secondary)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="active">فقط فضاهای فعال</option>
              <option value="read_only_over_quota">فقط عبور از سهمیه</option>
            </select>
          </div>

          {/* Cards vs List View Toggle */}
          <div
            role="group"
            aria-label="نحوه نمایش فضاهای کاری"
            className="inline-flex items-center rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] p-1 shrink-0 self-start"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'cards'}
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors ${
                viewMode === 'cards'
                  ? 'bg-[var(--tadbir-primary)] text-[var(--tadbir-text-on-primary)]'
                  : 'text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>کارت</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors ${
                viewMode === 'list'
                  ? 'bg-[var(--tadbir-primary)] text-[var(--tadbir-text-on-primary)]'
                  : 'text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>فهرست</span>
            </button>
          </div>
        </div>

        {/* Workspace Results */}
        {visibleWorkspaces.length === 0 ? (
          <div className="rounded-2xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] p-8 text-center space-y-2">
            <p className="text-[14px] font-semibold text-[var(--tadbir-text-primary)]">
              فضای کاری مطابق جستجو یا فیلتر فعلی یافت نشد
            </p>
            <p className="text-[12.5px] text-[var(--tadbir-text-muted)]">
              عبارت جستجو را تغییر دهید یا فیلتر مالک و وضعیت را به «همه» برگردانید.
            </p>
            <div className="pt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setOwnerFilter('all');
                  setWsSearchQuery('');
                  setStatusFilter('all');
                }}
              >
                بازنشانی فیلترها
              </Button>
            </div>
          </div>
        ) : viewMode === 'cards' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {visibleWorkspaces.map((ws) => {
              const isCurrent = strictActiveWorkspace?.id === ws.id;
              const isOver = ws.status === 'read_only_over_quota';
              return (
                <article
                  key={ws.id}
                  className={`rounded-2xl bg-[var(--tadbir-surface)] border p-5 flex flex-col justify-between gap-4 transition-colors shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
                    isCurrent
                      ? 'border-[var(--tadbir-primary)] ring-1 ring-[var(--tadbir-primary)]/15'
                      : 'border-[var(--tadbir-border)] hover:border-[var(--tadbir-primary-border)]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11.5px] font-medium text-[var(--tadbir-text-muted)] truncate">
                          {ws.ownerType === 'personal' ? 'حساب شخصی' : ws.ownerName}
                        </p>
                        <h3 className="text-[15.5px] font-bold text-[var(--tadbir-text-primary)] truncate mt-0.5">
                          {ws.name}
                        </h3>
                      </div>
                      {isCurrent ? (
                        <span className="text-[11.5px] font-semibold text-[var(--tadbir-primary-text)] shrink-0">
                          فضای فعال
                        </span>
                      ) : isOver ? (
                        <span className="text-[11.5px] font-semibold text-[var(--tadbir-error-fg)] shrink-0">
                          فقط‌خواندنی
                        </span>
                      ) : null}
                    </div>

                    <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] line-clamp-2 leading-relaxed">
                      {ws.description}
                    </p>

                    <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--tadbir-text-muted)] tabular-nums">
                      <span>{ws.myWorkspaceRoleTitle}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5" />
                        {toPersianDigits(ws.activatedModuleKeys.length)} از{' '}
                        {toPersianDigits(ws.entitledModuleKeys.length)} ماژول
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {toPersianDigits(ws.memberCount)} عضو
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleEnterWorkspace(ws)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[var(--tadbir-primary-subtle)] border border-[var(--tadbir-primary-border)] text-[var(--tadbir-primary-text)] hover:bg-[var(--tadbir-primary)] hover:border-[var(--tadbir-primary)] hover:text-[var(--tadbir-text-on-primary)] text-[12.5px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
                    >
                      <LayoutDashboard className="w-3.5 h-3.5" />
                      <span>{isCurrent ? 'ادامه در خانه فضا' : 'ورود به خانه فضا'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenConsole(ws)}
                      className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-xl text-[12.5px] font-medium text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
                    >
                      <span>ماژول‌ها و کنسول</span>
                      <ArrowUpLeft className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] overflow-x-auto shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <table className="w-full text-right text-[13px] min-w-[680px]">
              <thead>
                <tr className="border-b border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)] text-[12px] font-semibold text-[var(--tadbir-text-secondary)]">
                  <th className="py-3 px-4">نام فضای کاری</th>
                  <th className="py-3 px-4">مالک</th>
                  <th className="py-3 px-4">نقش شما</th>
                  <th className="py-3 px-4">ماژول‌های فعال</th>
                  <th className="py-3 px-4">وضعیت</th>
                  <th className="py-3 px-4 text-left">اقدام</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
                {visibleWorkspaces.map((ws) => {
                  const isCurrent = strictActiveWorkspace?.id === ws.id;
                  const isOver = ws.status === 'read_only_over_quota';
                  return (
                    <tr
                      key={ws.id}
                      className="hover:bg-[var(--tadbir-surface-hover)] transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[var(--tadbir-text-primary)]">
                          {ws.name}
                          {isCurrent && (
                            <span className="mr-2 text-[11px] font-semibold text-[var(--tadbir-primary-text)]">
                              (فعال)
                            </span>
                          )}
                        </div>
                        <p className="text-[11.5px] text-[var(--tadbir-text-muted)] truncate max-w-xs">
                          {ws.description}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-[var(--tadbir-text-secondary)]">
                        {ws.ownerType === 'personal' ? 'حساب شخصی' : ws.ownerName}
                      </td>
                      <td className="py-3.5 px-4 text-[var(--tadbir-text-muted)]">
                        {ws.myWorkspaceRoleTitle}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums text-[var(--tadbir-text-secondary)]">
                        {toPersianDigits(ws.activatedModuleKeys.length)} از{' '}
                        {toPersianDigits(ws.entitledModuleKeys.length)}
                      </td>
                      <td className="py-3.5 px-4">
                        {isOver ? (
                          <span className="text-[12px] font-semibold text-[var(--tadbir-error-fg)]">
                            عبور از سهمیه
                          </span>
                        ) : (
                          <span className="text-[12px] font-medium text-[var(--tadbir-success-fg)]">
                            فعال
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleEnterWorkspace(ws)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--tadbir-primary)] hover:bg-[var(--tadbir-primary-hover)] text-[var(--tadbir-text-on-primary)] text-[12px] font-semibold transition-colors"
                          >
                            <span>خانه فضا</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenConsole(ws)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--tadbir-border)] text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] text-[12px] font-medium transition-colors"
                          >
                            <span>ماژول‌ها</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 4. Isolated Development-Only Fixture Plan Simulator (Collapsed by default, NEVER shown when backend is connected) */}
      {!isBackendConnected && (
        <section
          aria-label="ابزار آزمایشی محیط توسعه"
          className="rounded-2xl bg-[var(--tadbir-surface-subtle)] border border-dashed border-[var(--tadbir-border-strong)] overflow-hidden"
        >
          <button
            type="button"
            aria-expanded={devSimulatorOpen}
            onClick={() => setDevSimulatorOpen((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between gap-3 text-right hover:bg-[var(--tadbir-surface-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <FlaskConical className="w-4 h-4 text-[var(--tadbir-text-muted)] shrink-0" />
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold text-[var(--tadbir-text-secondary)]">
                  شبیه‌ساز محیط توسعه (داده آزمایشی — غیرتجاری)
                </p>
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)] truncate">
                  فقط برای بررسی وضعیت سهمیه و دسترسی ماژول‌ها در حالت آفلاین؛ بدون پرداخت واقعی و بدون تغییر نقش‌های RBAC.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--tadbir-text-secondary)] shrink-0">
              <span>{devSimulatorOpen ? 'بستن' : 'باز کردن'}</span>
              {devSimulatorOpen ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>

          {devSimulatorOpen && (
            <div className="px-4 pb-4 pt-2 border-t border-[var(--tadbir-border-subtle)] space-y-3">
              <p className="text-[12px] text-[var(--tadbir-text-secondary)] leading-relaxed">
                مالک انتخاب‌شده جهت شبیه‌سازی:{' '}
                <strong className="text-[var(--tadbir-text-primary)]">
                  {inspectedOwner.ownerLabel}
                </strong>
                . تغییر آزمایشی طرح فقط فهرست ماژول‌های مجاز طرح و سهمیه را به‌روزرسانی می‌کند و هیچ‌گاه مجوزهای نقش (RBAC) کاربران را افزایش نمی‌دهد.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {devPlansForOwner.map((plan) => {
                  const isActivePlan = ownerUsage.subscription?.planCode === plan.code;
                  return (
                    <button
                      key={plan.code}
                      type="button"
                      disabled={isActivePlan}
                      onClick={() =>
                        changeOwnerSubscriptionPlan({
                          ownerType: inspectedOwner.ownerType,
                          ownerId: inspectedOwner.ownerId,
                          planCode: plan.code,
                        })
                      }
                      className={`px-3 py-1.5 rounded-xl text-[12px] font-medium border transition-colors ${
                        isActivePlan
                          ? 'bg-[var(--tadbir-surface-selected)] border-[var(--tadbir-primary-border)] text-[var(--tadbir-primary-text)] cursor-default'
                          : 'bg-[var(--tadbir-surface)] border-[var(--tadbir-border)] text-[var(--tadbir-text-secondary)] hover:border-[var(--tadbir-primary)]'
                      }`}
                    >
                      {plan.name} {isActivePlan ? '(فعال)' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Create Workspace Modal */}
      <Modal
        open={createWsOpen}
        onClose={() => setCreateWsOpen(false)}
        title="ایجاد فضای کاری جدید"
        subtitle="مالکیت فضای کاری (حساب شخصی یا سازمان) سقف فضاها، اعضا و ماژول‌های مجاز را مشخص می‌کند."
        size="md"
      >
        <form onSubmit={handleCreateWs} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="hub-ws-owner"
              className="block text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]"
            >
              بستر مالکیت فضای کاری
            </label>
            <select
              id="hub-ws-owner"
              value={wsOwnerChoice}
              onChange={(e) => {
                setWsOwnerChoice(e.target.value);
                setWsFormError(null);
              }}
              className="w-full h-10 px-3 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] text-[13px] text-[var(--tadbir-text-primary)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            >
              <option value="personal">حساب شخصی ({user.fullName})</option>
              {organizations.map((org) => (
                <option key={org.id} value={`org:${org.id}`}>
                  سازمان: {org.name} ({org.subscriptionPlanName})
                </option>
              ))}
            </select>
          </div>

          <div
            className={`rounded-xl p-3 text-[12px] border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              !modalOwnerUsage.canCreateWorkspace
                ? 'bg-[var(--tadbir-error-bg)] border-[var(--tadbir-error-border)] text-[var(--tadbir-error-fg)]'
                : 'bg-[var(--tadbir-surface-subtle)] border-[var(--tadbir-border-subtle)] text-[var(--tadbir-text-secondary)]'
            }`}
          >
            <div>
              {modalOwnerUsage.limits ? (
                <p className="font-semibold">
                  سهمیه فضاهای کاری:{' '}
                  <span className="tabular-nums">
                    {toPersianDigits(modalOwnerUsage.workspacesUsed)} از{' '}
                    {toPersianDigits(modalOwnerUsage.limits.workspaces)}
                  </span>
                </p>
              ) : (
                <p className="font-semibold">اطلاعات سهمیه این مالک در دسترس نیست</p>
              )}
              {!modalOwnerUsage.canCreateWorkspace && (
                <p className="mt-1 text-[11.5px]">
                  {modalOwnerUsage.unavailableReasonFa ??
                    'سقف فضاهای کاری پر شده یا حساب در وضعیت عبور از سهمیه است.'}
                </p>
              )}
            </div>
            {!modalOwnerUsage.canCreateWorkspace && modalOwnerBilling.plansPath && (
              <Link
                to={modalOwnerBilling.plansPath}
                onClick={() => setCreateWsOpen(false)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--tadbir-surface)] border border-current/25 text-[12px] font-semibold shrink-0 hover:opacity-90"
              >
                <span>مشاهده طرح‌ها</span>
                <ArrowUpLeft className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="hub-ws-name"
              className="block text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]"
            >
              نام فضای کاری <span className="text-[var(--tadbir-error-fg)]">*</span>
            </label>
            <input
              id="hub-ws-name"
              type="text"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              placeholder="مثلاً: فضای کاری محصول و طراحی"
              className="w-full h-10 px-3 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] text-[13px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="hub-ws-desc"
              className="block text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]"
            >
              توضیحات کوتاه
            </label>
            <textarea
              id="hub-ws-desc"
              rows={2}
              value={wsDesc}
              onChange={(e) => setWsDesc(e.target.value)}
              placeholder="محدوده کار و تیم این فضای کاری..."
              className="w-full p-3 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] text-[13px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>

          {wsFormError && (
            <p className="text-[12px] text-[var(--tadbir-error-fg)] bg-[var(--tadbir-error-bg)] border border-[var(--tadbir-error-border)] px-3 py-2 rounded-xl">
              {wsFormError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateWsOpen(false)}>
              انصراف
            </Button>
            <Button
              variant="primary"
              type="submit"
              disabled={!modalOwnerUsage.canCreateWorkspace}
              icon={<Plus className="w-4 h-4" />}
            >
              ساخت و ورود به فضا
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Organization Modal */}
      <Modal
        open={createOrgOpen}
        onClose={() => setCreateOrgOpen(false)}
        title="ساخت سازمان جدید"
        subtitle="سازمان جدید با طرح پایه رایگان سازمانی ایجاد می‌شود و مدیریت اعضا، نقش‌ها و اشتراک جداگانه خواهد داشت."
        size="md"
      >
        <form onSubmit={handleCreateOrg} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="hub-org-name"
              className="block text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]"
            >
              نام سازمان <span className="text-[var(--tadbir-error-fg)]">*</span>
            </label>
            <input
              id="hub-org-name"
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="مثلاً: گروه نرم‌افزاری سپهر"
              className="w-full h-10 px-3 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] text-[13px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="hub-org-slug"
              className="block text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]"
            >
              شناسه یکتا (Slug) <span className="text-[var(--tadbir-error-fg)]">*</span>
            </label>
            <input
              id="hub-org-slug"
              type="text"
              dir="ltr"
              value={orgSlug}
              onChange={(e) => setOrgSlug(e.target.value)}
              placeholder="sepehr-software"
              className="w-full h-10 px-3 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] text-[13px] font-mono text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="hub-org-desc"
              className="block text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]"
            >
              توضیحات کوتاه
            </label>
            <textarea
              id="hub-org-desc"
              rows={2}
              value={orgDesc}
              onChange={(e) => setOrgDesc(e.target.value)}
              placeholder="حوزه فعالیت سازمان..."
              className="w-full p-3 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] text-[13px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>

          {orgFormError && (
            <p className="text-[12px] text-[var(--tadbir-error-fg)] bg-[var(--tadbir-error-bg)] border border-[var(--tadbir-error-border)] px-3 py-2 rounded-xl">
              {orgFormError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOrgOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" type="submit" icon={<Building2 className="w-4 h-4" />}>
              ایجاد سازمان و فضای اولیه
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default WorkspaceHubPage;
