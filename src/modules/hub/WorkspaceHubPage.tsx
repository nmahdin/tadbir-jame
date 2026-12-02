import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowUpLeft,
  Building2,
  Check,
  ChevronDown,
  CreditCard,
  Layers,
  LayoutDashboard,
  Plus,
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
import { buildModuleLauncherModel } from '../../core/navigation/moduleShellRegistry';
import { getDomainAccentForModule } from '../../core/theme/domainAccents';
import { renderNavIcon } from '../../components/layout/navIcons';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { OceanInput, OceanSelect, OceanStatusBadge } from '../../shared/ocean-ui/OceanPrimitives';
import { OceanDataTable, type OceanColumn } from '../../shared/ocean-ui/OceanDataTable';
import {
  OceanActiveFilterChips,
  OceanViewSwitcher,
} from '../../shared/ocean-ui/OceanPresentationPrimitives';
import type { ActiveFilterChip } from '../../shared/ocean-ui/tableEngine';
import {
  STAGGER_CONTAINER_MOTION,
  STAGGER_ITEM_MOTION,
} from '../../components/ui/motionPresets';
import {
  WORKSPACE_TEMPLATES,
  type WorkspaceTemplateDefinition,
} from '../../core/templates/workspaceTemplates';

const SPOTLIGHT_MODULE_KEYS = ['sales', 'catalog', 'inventory', 'finance', 'crm', 'projects'] as const;

export function WorkspaceHubPage() {
  const navigate = useNavigate();
  const {
    user,
    organizations,
    workspaces,
    subscriptions,
    plans,
    registeredModules,
    strictActiveWorkspace,
    setActiveWorkspaceId,
    createWorkspace,
    createOrganization,
  } = useTadbir();

  // Directory & Owner Filter State
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [ownerDropdownOpen, setOwnerDropdownOpen] = useState(false);
  const [ownerSearchQuery, setOwnerSearchQuery] = useState('');
  const [wsSearchQuery, setWsSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'read_only_over_quota'>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');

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
  const [wsTemplateId, setWsTemplateId] =
    useState<WorkspaceTemplateDefinition['id']>('event_program');
  const [wsFormError, setWsFormError] = useState<string | null>(null);

  // Create Organization Modal State
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [orgDesc, setOrgDesc] = useState('');
  const [orgFormError, setOrgFormError] = useState<string | null>(null);

  // Active Workspace Spotlight Shortcuts (Sales/Invoices, Products, Inventory, Finance, CRM, Projects)
  const spotlightModules = useMemo(() => {
    if (!strictActiveWorkspace) return [];
    const launcher = buildModuleLauncherModel({
      pathname: '/',
      query: '',
      activeWorkspace: strictActiveWorkspace,
      organizations,
      registeredModules,
      pinnedModuleKeys: null,
      lastVisitedMap: {},
      filterMode: 'available',
    });
    const allAvailable = launcher.groups.flatMap((g) =>
      g.items
        .filter((i) => i.canOpen && i.targetPath)
        .map((i) => ({ ...i, categoryTitleFa: g.category.labelFa }))
    );
    const prioritized = SPOTLIGHT_MODULE_KEYS.map((key) =>
      allAvailable.find((item) => item.moduleKey === key)
    ).filter((item): item is NonNullable<typeof item> => Boolean(item));
    if (prioritized.length >= 6) return prioritized.slice(0, 6);
    const seen = new Set(prioritized.map((p) => p.moduleKey));
    for (const item of allAvailable) {
      if (!seen.has(item.moduleKey)) {
        prioritized.push(item);
        seen.add(item.moduleKey);
      }
      if (prioritized.length >= 6) break;
    }
    return prioritized;
  }, [strictActiveWorkspace, organizations, registeredModules]);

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

  const hubFilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (ownerFilter !== 'all') {
      chips.push({
        id: 'hub-owner',
        label: 'مالک',
        valueLabel: selectedOwnerOption?.label ?? 'انتخاب‌شده',
        onRemove: () => setOwnerFilter('all'),
      });
    }
    if (statusFilter !== 'all') {
      chips.push({
        id: 'hub-status',
        label: 'وضعیت',
        valueLabel: statusFilter === 'active' ? 'فقط فضاهای فعال' : 'عبور از سهمیه',
        onRemove: () => setStatusFilter('all'),
      });
    }
    if (wsSearchQuery.trim()) {
      chips.push({
        id: 'hub-search',
        label: 'جستجو',
        valueLabel: wsSearchQuery.trim(),
        onRemove: () => setWsSearchQuery(''),
      });
    }
    return chips;
  }, [ownerFilter, selectedOwnerOption, statusFilter, wsSearchQuery]);

  const workspaceColumns = useMemo<OceanColumn<Workspace>[]>(
    () => [
      {
        id: 'name',
        label: 'نام فضای کاری',
        mandatory: true,
        sortable: true,
        sortValue: (ws) => ws.name,
        render: (ws) => {
          const isCurrent = strictActiveWorkspace?.id === ws.id;
          return (
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[var(--tadbir-text-primary)] truncate">
                  {ws.name}
                </span>
                {isCurrent && <OceanStatusBadge tone="info" label="فعال" />}
              </div>
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)] truncate max-w-xs">
                {ws.description}
              </p>
            </div>
          );
        },
      },
      {
        id: 'owner',
        label: 'مالک',
        sortable: true,
        sortValue: (ws) => (ws.ownerType === 'personal' ? 'حساب شخصی' : ws.ownerName),
        groupValue: (ws) => (ws.ownerType === 'personal' ? 'حساب شخصی' : ws.ownerName),
        render: (ws) => (
          <span className="text-[var(--tadbir-text-secondary)]">
            {ws.ownerType === 'personal' ? 'حساب شخصی' : ws.ownerName}
          </span>
        ),
      },
      {
        id: 'role',
        label: 'نقش شما',
        hideInSimple: true,
        render: (ws) => (
          <span className="text-[var(--tadbir-text-muted)]">{ws.myWorkspaceRoleTitle}</span>
        ),
      },
      {
        id: 'modules',
        label: 'ماژول‌های فعال',
        sortable: true,
        sortValue: (ws) => ws.activatedModuleKeys.length,
        render: (ws) => (
          <span className="tabular-nums text-[var(--tadbir-text-secondary)]">
            {toPersianDigits(ws.activatedModuleKeys.length)} از{' '}
            {toPersianDigits(ws.entitledModuleKeys.length)}
          </span>
        ),
      },
      {
        id: 'status',
        label: 'وضعیت',
        groupValue: (ws) => (ws.status === 'read_only_over_quota' ? 'عبور از سهمیه' : 'فعال'),
        render: (ws) =>
          ws.status === 'read_only_over_quota' ? (
            <OceanStatusBadge tone="danger" label="عبور از سهمیه" />
          ) : (
            <OceanStatusBadge tone="success" label="فعال" />
          ),
      },
      {
        id: 'actions',
        label: 'اقدام',
        align: 'left',
        render: (ws) => (
          <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
            <Button variant="primary" size="xs" onClick={() => handleEnterWorkspace(ws)}>
              خانه فضا
            </Button>
            <Button variant="secondary" size="xs" onClick={() => handleOpenConsole(ws)}>
              ماژول‌ها
            </Button>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [strictActiveWorkspace]
  );

  // Current inspected owner context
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
      templateId: wsTemplateId,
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
      description: orgDesc.trim() || 'سازمان ثبت‌شده در OceanHub',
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

  return (
    <div className="space-y-6 pb-10">
      {/* 1. Executive Launchpad Header */}
      <header className="rounded-[18px] bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-glass-border)] backdrop-blur-xl px-5 py-4.5 sm:px-6 sm:py-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[var(--tadbir-shadow-card)]">
        <div className="min-w-0 space-y-1">
          <p className="text-[12px] font-medium text-[var(--tadbir-text-muted)] flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>خوش آمدید، {user.fullName}</span>
            <span aria-hidden="true">·</span>
            <span>
              {toPersianDigits(workspaces.filter((w) => w.status !== 'archived').length)} فضای کاری در دسترس
            </span>
          </p>
          <h1 className="text-[21px] sm:text-[24px] font-bold tracking-tight text-[var(--tadbir-text-primary)]">
            مرکز کار و فضاهای OceanHub
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {strictActiveWorkspace && (
            <Link
              to="/dashboard"
              className="btn-brand-primary inline-flex items-center justify-center gap-2 h-10 px-5 rounded-[12px] text-[13px] font-semibold"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>داشبورد «{strictActiveWorkspace.name}»</span>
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

      {/* 2. Immediate Core Shortcuts for Active Workspace */}
      {strictActiveWorkspace && spotlightModules.length > 0 && (
        <section aria-labelledby="hub-spotlight-heading" className="space-y-3.5">
          <div className="flex items-center justify-between gap-2 px-1">
            <div>
              <h2
                id="hub-spotlight-heading"
                className="text-[15px] font-bold text-[var(--tadbir-text-primary)]"
              >
                دسترسی فوری در «{strictActiveWorkspace.name}»
              </h2>
              <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                ورود مستقیم به پرکاربردترین بخش‌های عملیاتی فضای کاری فعال
              </p>
            </div>
            <Link
              to="/dashboard"
              className="px-3.5 py-1.5 rounded-full bg-[var(--tadbir-primary-subtle)] text-[12px] font-semibold text-[var(--tadbir-primary-text)] hover:bg-[var(--tadbir-surface-hover)] inline-flex items-center gap-1 shrink-0 transition-colors"
            >
              <span>همه ماژول‌های این فضا</span>
              <ArrowUpLeft className="w-3.5 h-3.5" />
            </Link>
          </div>

          <motion.div
            variants={STAGGER_CONTAINER_MOTION}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5"
          >
            {spotlightModules.map((mod) => {
              const modAccent = getDomainAccentForModule(mod.moduleKey);
              return (
                <motion.div key={mod.moduleKey} variants={STAGGER_ITEM_MOTION}>
                  <Link
                    to={mod.targetPath!}
                    className="group h-full rounded-[18px] bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-glass-border)] backdrop-blur-xl p-4 flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-1 shadow-[var(--tadbir-shadow-card)] hover:shadow-[var(--tadbir-shadow-elevated)]"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all ${modAccent.softBgClass} ${modAccent.textClass} ${modAccent.hoverSoftBgClass}`}
                      >
                        {renderNavIcon(mod.iconKey, 'w-5 h-5')}
                      </span>
                      <ArrowUpLeft
                        className={`w-3.5 h-3.5 text-[var(--tadbir-text-muted)] transition-transform group-hover:-translate-x-0.5 ${modAccent.textClass}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[13px] font-bold text-[var(--tadbir-text-primary)] truncate transition-colors">
                        {mod.titleFa}
                      </h3>
                      <p className="text-[11px] text-[var(--tadbir-text-muted)] truncate mt-0.5">
                        {mod.categoryTitleFa}
                      </p>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </motion.div>
        </section>
      )}

      {/* 3. Owner Context & Subscription Summary Strip */}
      <section
        aria-label="خلاصه مالک انتخاب‌شده و وضعیت اشتراک"
        className="rounded-[18px] bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-glass-border)] backdrop-blur-xl p-5 shadow-[var(--tadbir-shadow-card)]"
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
                  className="ocean-btn-secondary inline-flex items-center gap-1.5 h-9 px-4 rounded-[10px] text-[12.5px] font-medium"
                >
                  <CreditCard className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                  <span>اشتراک و سهمیه</span>
                </Link>
                {ownerBilling.plansPath && (
                  <Link
                    to={ownerBilling.plansPath}
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-[10px] bg-[var(--tadbir-primary-subtle)] hover:bg-[var(--tadbir-surface-hover)] text-[var(--tadbir-primary-text)] text-[12.5px] font-semibold transition-colors"
                  >
                    <span>مقایسه طرح‌ها</span>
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
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] text-[12.5px] font-medium text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] transition-colors"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>مدیریت سازمان</span>
              </Link>
            )}
            {inspectedOwner.ownerType === 'personal' && (
              <Link
                to="/personal"
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] text-[12.5px] font-medium text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] transition-colors"
              >
                <User className="w-3.5 h-3.5" />
                <span>حساب شخصی</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* 4. Workspace Directory */}
      <section aria-labelledby="hub-directory-heading" className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <h2 id="hub-directory-heading" className="sr-only">
              فهرست فضاهای کاری
            </h2>

            {/* Searchable Owner Selector */}
            <div ref={ownerDropdownRef} className="relative w-full sm:w-64">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={ownerDropdownOpen}
                aria-label="انتخاب مالک یا سازمان"
                onClick={() => setOwnerDropdownOpen((v) => !v)}
                className="w-full h-10 px-3.5 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] text-[13px] text-[var(--tadbir-text-primary)] flex items-center justify-between gap-2 hover:border-[var(--tadbir-primary-border)] transition-colors cursor-pointer"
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
                    <OceanInput
                      controlSize="sm"
                      clearable
                      value={ownerSearchQuery}
                      onChange={(e) => setOwnerSearchQuery(e.target.value)}
                      placeholder="جستجوی حساب یا سازمان..."
                      aria-label="جستجوی حساب یا سازمان"
                      autoFocus
                    />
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
                              className={`w-full text-right px-3 py-2 rounded-xl flex items-center justify-between gap-2 transition-colors cursor-pointer ${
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
                                {isSelected && (
                                  <Check className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                                )}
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
            <div className="flex-1 min-w-[200px]">
              <OceanInput
                controlSize="sm"
                clearable
                value={wsSearchQuery}
                onChange={(e) => setWsSearchQuery(e.target.value)}
                placeholder="جستجوی فضای کاری بر اساس نام، مالک یا نقش..."
                aria-label="جستجوی فضاهای کاری"
              />
            </div>

            {/* Status Filter */}
            <OceanSelect
              size="sm"
              fullWidth={false}
              aria-label="فیلتر وضعیت فضای کاری"
              value={statusFilter}
              onValueChange={(val) =>
                setStatusFilter(val as 'all' | 'active' | 'read_only_over_quota')
              }
              options={[
                { value: 'all', label: 'همه وضعیت‌ها' },
                { value: 'active', label: 'فقط فضاهای فعال' },
                { value: 'read_only_over_quota', label: 'فقط عبور از سهمیه' },
              ]}
            />
          </div>

          <OceanViewSwitcher
            modes={['cards', 'table']}
            value={viewMode === 'list' ? 'table' : 'cards'}
            onChange={(m) => setViewMode(m === 'table' ? 'list' : 'cards')}
            ariaLabel="نحوه نمایش فضاهای کاری"
          />
        </div>

        <OceanActiveFilterChips
          chips={hubFilterChips}
          onResetAll={
            hubFilterChips.length > 0
              ? () => {
                  setOwnerFilter('all');
                  setWsSearchQuery('');
                  setStatusFilter('all');
                }
              : undefined
          }
        />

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
                  className={`rounded-[18px] bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-glass-border)] backdrop-blur-xl p-5 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-1 shadow-[var(--tadbir-shadow-card)] hover:shadow-[var(--tadbir-shadow-elevated)] ${
                    isCurrent ? 'ring-2 ring-[var(--tadbir-primary)]/40' : ''
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11.5px] font-medium text-[var(--tadbir-text-muted)] truncate">
                          {ws.ownerType === 'personal' ? 'حساب شخصی' : ws.ownerName}
                        </p>
                        <h3 className="text-[16px] font-bold text-[var(--tadbir-text-primary)] truncate mt-0.5">
                          {ws.name}
                        </h3>
                      </div>
                      {isCurrent ? (
                        <span className="px-2.5 py-1 rounded-full bg-gradient-to-l from-[#2563EB] to-[#3B82F6] text-white text-[11px] font-semibold shrink-0 shadow-xs">
                          فضای فعال
                        </span>
                      ) : isOver ? (
                        <span className="px-2.5 py-1 rounded-full bg-[var(--tadbir-error-bg)] text-[var(--tadbir-error-fg)] text-[11px] font-semibold shrink-0">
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

                  <div className="pt-3.5 border-t border-[var(--tadbir-border-subtle)]/70 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleEnterWorkspace(ws)}
                      className={`inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-[10px] text-[12.5px] font-semibold transition-all active:scale-[0.98] cursor-pointer ${
                        isCurrent
                          ? 'btn-brand-primary'
                          : 'bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)] hover:bg-gradient-to-l hover:from-[#2563EB] hover:to-[#3B82F6] hover:text-white'
                      }`}
                    >
                      <LayoutDashboard className="w-3.5 h-3.5" />
                      <span>{isCurrent ? 'ادامه در فضا' : 'ورود به فضا'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenConsole(ws)}
                      className="inline-flex items-center gap-1 h-9 px-3.5 rounded-[10px] text-[12.5px] font-medium text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] transition-colors cursor-pointer"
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
          <OceanDataTable<Workspace>
            tableId="hub-workspaces-table"
            rows={visibleWorkspaces}
            totalUnfilteredCount={workspaces.filter((w) => w.status !== 'archived').length}
            columns={workspaceColumns}
            onRowClick={(ws) => handleEnterWorkspace(ws)}
            emptyTitle="فضای کاری مطابق فیلترها یافت نشد"
            emptyDescription="فیلتر مالک، وضعیت یا جستجو را تغییر دهید."
          />
        )}
      </section>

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
            <OceanSelect
              id="hub-ws-owner"
              value={wsOwnerChoice}
              onValueChange={(val) => {
                setWsOwnerChoice(val);
                setWsFormError(null);
              }}
              options={[
                { value: 'personal', label: `حساب شخصی (${user.fullName})` },
                ...organizations.map((org) => ({
                  value: `org:${org.id}`,
                  label: `سازمان: ${org.name} (${org.subscriptionPlanName})`,
                })),
              ]}
            />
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

          <div className="space-y-2">
            <p className="block text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">
              انتخاب قالب آماده فضای کاری
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {WORKSPACE_TEMPLATES.map((tpl) => {
                const selected = wsTemplateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setWsTemplateId(tpl.id)}
                    className={`text-right rounded-[12px] border p-2.5 transition-all cursor-pointer ${
                      selected
                        ? 'border-[#2563EB] bg-[#EFF6FF]/75 dark:bg-blue-950/35'
                        : 'border-[var(--tadbir-border)] bg-[var(--tadbir-surface)] hover:bg-[var(--tadbir-surface-hover)]'
                    }`}
                  >
                    <p className="text-[12.5px] font-bold text-[var(--tadbir-text-primary)]">
                      {tpl.titleFa}
                    </p>
                    <p className="text-[11px] text-[var(--tadbir-text-muted)] line-clamp-2 mt-0.5">
                      {tpl.subtitleFa}
                    </p>
                  </button>
                );
              })}
            </div>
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
