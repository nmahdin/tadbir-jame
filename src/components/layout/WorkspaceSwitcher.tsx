import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Briefcase,
  Building2,
  Check,
  ChevronsUpDown,
  CreditCard,
  Layers,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { computeOwnerUsageSummary, toPersianDigits } from '../../core/logic/platformRules';
import {
  hasAnyPlatformPermission,
  normalizeSearchText,
  resolveActiveOrganizationForContext,
  resolveOperationalEnvironment,
  resolveTargetPathAfterWorkspaceSwitch,
} from '../../core/navigation/navigationRegistry';
import type { BillingOwnerType, Workspace } from '../../core/types';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { OCEAN_POPOVER_MOTION } from '../ui/motionPresets';

function WorkspaceIcon({
  iconKey,
  className = 'w-4 h-4',
}: {
  iconKey: Workspace['iconKey'];
  className?: string;
}) {
  if (iconKey === 'user') return <User className={className} />;
  if (iconKey === 'briefcase') return <Briefcase className={className} />;
  if (iconKey === 'building') return <Building2 className={className} />;
  return <Layers className={className} />;
}

interface WorkspaceSwitcherProps {
  collapsed: boolean;
  isMobile?: boolean;
  onAfterSelect?: () => void;
}

export function WorkspaceSwitcher({
  collapsed,
  isMobile = false,
  onAfterSelect,
}: WorkspaceSwitcherProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    user,
    organizations,
    workspaces,
    orgMembers,
    subscriptions,
    plans,
    registeredModules,
    activeWorkspace,
    activeOrganizationId,
    activeOwnerSubscription,
    switchEnvironment,
    createWorkspace,
    createOrganization,
    pushToast,
  } = useTadbir();

  const currentEnvironment = useMemo(
    () => resolveOperationalEnvironment(location.pathname),
    [location.pathname]
  );

  const activeOrganization = useMemo(
    () =>
      resolveActiveOrganizationForContext({
        pathname: location.pathname,
        organizations,
        activeOrganizationId,
        activeWorkspace,
      }),
    [location.pathname, organizations, activeOrganizationId, activeWorkspace]
  );

  const canAccessPlatform = useMemo(() => hasAnyPlatformPermission(user), [user]);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Quick Create Workspace Modal State
  const [createWsOpen, setCreateWsOpen] = useState(false);
  const [wsName, setWsName] = useState('');
  const [wsDesc, setWsDesc] = useState('');
  const [wsOwnerChoice, setWsOwnerChoice] = useState<string>('personal');
  const [wsError, setWsError] = useState<string | null>(null);

  // Quick Create Organization Modal State
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [orgDesc, setOrgDesc] = useState('');
  const [orgError, setOrgError] = useState<string | null>(null);

  const closePopover = (restoreFocus = false) => {
    setOpen(false);
    setQuery('');
    if (restoreFocus) {
      window.setTimeout(() => triggerRef.current?.focus(), 0);
    }
  };

  const toggleOpen = () => {
    setOpen((prev) => {
      if (prev) return false;
      const rect = triggerRef.current?.getBoundingClientRect();
      if (rect) {
        setPos({
          top: collapsed && !isMobile ? Math.max(12, rect.top) : rect.bottom + 8,
          right:
            collapsed && !isMobile
              ? Math.max(16, window.innerWidth - rect.left + 10)
              : Math.max(12, window.innerWidth - rect.right),
        });
      }
      return true;
    });
  };

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => searchInputRef.current?.focus(), 40);
    const onDocMouseDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(t) &&
        (!menuRef.current || !menuRef.current.contains(t))
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePopover(true);
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('mousedown', onDocMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const personalSub = subscriptions.find((s) => s.ownerType === 'personal');
  const personalUsage = useMemo(
    () =>
      computeOwnerUsageSummary({
        ownerType: 'personal',
        ownerId: user.id,
        workspaces,
        orgMembers,
        subscription: personalSub,
        plans,
      }),
    [user.id, workspaces, orgMembers, personalSub, plans]
  );

  const q = normalizeSearchText(query);
  const personalWorkspaces = useMemo(
    () =>
      workspaces.filter(
        (w) =>
          w.ownerType === 'personal' &&
          (!q ||
            normalizeSearchText(w.name).includes(q) ||
            normalizeSearchText(w.ownerName).includes(q))
      ),
    [workspaces, q]
  );

  const orgGroups = useMemo(
    () =>
      organizations.map((org) => {
        const sub = subscriptions.find(
          (s) => s.ownerType === 'organization' && s.ownerId === org.id
        );
        const usage = computeOwnerUsageSummary({
          ownerType: 'organization',
          ownerId: org.id,
          workspaces,
          orgMembers,
          subscription: sub,
          plans,
        });
        const orgMatches = !q || normalizeSearchText(org.name).includes(q);
        const wsList = workspaces.filter(
          (w) =>
            w.ownerType === 'organization' &&
            w.ownerId === org.id &&
            (orgMatches || normalizeSearchText(w.name).includes(q))
        );
        return { org, sub, usage, wsList, orgMatches };
      }),
    [organizations, subscriptions, workspaces, orgMembers, plans, q]
  );

  const selectedOwnerQuota = useMemo(() => {
    const ownerType: BillingOwnerType = wsOwnerChoice === 'personal' ? 'personal' : 'organization';
    const ownerId = wsOwnerChoice === 'personal' ? user.id : wsOwnerChoice.replace('org:', '');
    const sub = subscriptions.find((s) => s.ownerType === ownerType && s.ownerId === ownerId);
    return computeOwnerUsageSummary({
      ownerType,
      ownerId,
      workspaces,
      orgMembers,
      subscription: sub,
      plans,
    });
  }, [wsOwnerChoice, user.id, subscriptions, workspaces, orgMembers, plans]);

  const handleSelectWorkspace = (ws: Workspace) => {
    const switchResult = switchEnvironment({ targetShell: 'workspace', targetWorkspaceId: ws.id });
    if (!switchResult.allowed) {
      closePopover(false);
      return;
    }
    const { targetPath, fallbackNotice } = resolveTargetPathAfterWorkspaceSwitch({
      currentPathname: location.pathname,
      targetWorkspace: ws,
      registeredModules,
    });
    closePopover(false);
    if (targetPath !== location.pathname) {
      navigate(targetPath);
    }
    if (fallbackNotice) {
      pushToast({
        tone: 'info',
        title: 'تغییر مسیر متناسب با فضای کاری',
        description: fallbackNotice,
      });
    }
    onAfterSelect?.();
  };

  const handleSelectOrganization = (orgId: string) => {
    const res = switchEnvironment({
      targetShell: 'organization',
      targetOrganizationId: orgId,
    });
    closePopover(false);
    if (res.allowed) {
      navigate(res.redirectPath);
    }
    onAfterSelect?.();
  };

  const handleManagePersonalAccount = (targetRoute: '/personal' | '/billing') => {
    const firstPersonalWs = workspaces.find(
      (w) => w.ownerType === 'personal' && w.ownerId === user.id && w.status !== 'archived'
    );
    if (firstPersonalWs) {
      switchEnvironment({ targetShell: 'workspace', targetWorkspaceId: firstPersonalWs.id });
    }
    closePopover(false);
    navigate(targetRoute);
    onAfterSelect?.();
  };

  const handleSelectPlatform = () => {
    const res = switchEnvironment({ targetShell: 'platform' });
    closePopover(false);
    if (res.allowed) {
      navigate(res.redirectPath);
    }
    onAfterSelect?.();
  };

  const handleCreateWsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ownerType: BillingOwnerType = wsOwnerChoice === 'personal' ? 'personal' : 'organization';
    const ownerId = wsOwnerChoice === 'personal' ? user.id : wsOwnerChoice.replace('org:', '');
    const res = createWorkspace({
      name: wsName,
      description: wsDesc,
      ownerType,
      ownerId,
    });
    if (!res.ok) {
      setWsError(res.message);
      return;
    }
    setCreateWsOpen(false);
    setWsName('');
    setWsDesc('');
    setWsError(null);
    if (res.createdId) {
      navigate(`/workspaces/${res.createdId}`);
    }
  };

  const handleCreateOrgSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createOrganization({
      name: orgName,
      slug: orgSlug,
      description: orgDesc,
    });
    if (!res.ok) {
      setOrgError(res.message);
      return;
    }
    setCreateOrgOpen(false);
    setOrgName('');
    setOrgSlug('');
    setOrgDesc('');
    setOrgError(null);
    if (res.createdId) {
      switchEnvironment({ targetShell: 'organization', targetOrganizationId: res.createdId });
      navigate(`/organizations/${res.createdId}`);
    }
  };

  const isOverQuota =
    currentEnvironment === 'workspace' && activeWorkspace.status === 'read_only_over_quota';

  // Active environment identity rendered in the switcher trigger button
  const triggerTitle =
    currentEnvironment === 'platform'
      ? 'مدیریت پلتفرم OceanHub'
      : currentEnvironment === 'organization'
        ? activeOrganization?.name ?? 'مدیریت سازمان‌ها'
        : activeWorkspace.name;

  const triggerSubtitleLeft =
    currentEnvironment === 'platform'
      ? 'محیط راهبری سامانه'
      : currentEnvironment === 'organization'
        ? 'مدیریت سازمان'
        : activeWorkspace.ownerType === 'personal'
          ? 'حساب شخصی'
          : activeWorkspace.ownerName;

  const triggerSubtitleRight =
    currentEnvironment === 'platform'
      ? 'ادمین'
      : currentEnvironment === 'organization'
        ? activeOrganization?.subscriptionPlanName ?? `${toPersianDigits(organizations.length)} سازمان`
        : activeOwnerSubscription?.planName ?? 'رایگان';

  const emblemClasses =
    currentEnvironment === 'platform'
      ? 'bg-gradient-to-br from-amber-500 to-orange-600 shadow-[0_4px_12px_-4px_rgba(217,119,6,0.42)]'
      : currentEnvironment === 'organization'
        ? 'bg-gradient-to-br from-indigo-600 to-violet-600 shadow-[0_4px_12px_-4px_rgba(79,70,229,0.42)]'
        : activeWorkspace.ownerType === 'personal'
          ? 'app-brand-emblem'
          : 'bg-gradient-to-br from-indigo-600 to-blue-600 shadow-[0_4px_12px_-4px_rgba(79,70,229,0.42)]';

  const popoverPortal =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {open && pos && (
              <motion.div
                ref={menuRef}
                dir="rtl"
                {...OCEAN_POPOVER_MOTION}
                style={{
                  position: 'fixed',
                  top: pos.top,
                  right: pos.right,
                  zIndex: 95,
                }}
                role="dialog"
                aria-label="تغییر محیط عملیاتی، سازمان و فضای کاری"
                className="w-[340px] max-w-[calc(100vw-24px)] ocean-glass-overlay rounded-[22px] overflow-hidden"
              >
                {/* Search bar inside switcher */}
                <div className="p-3 bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-[var(--tadbir-text-primary)]">
                      تغییر محیط و فضای کاری
                    </span>
                    <span className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums">
                      {toPersianDigits(workspaces.length)} فضا · {toPersianDigits(organizations.length)} سازمان
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <Search className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)] absolute right-2.5 pointer-events-none" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="جستجوی فضای کاری یا سازمان..."
                      className="w-full h-8.5 pr-8 pl-3 rounded-xl bg-[var(--tadbir-control-bg)] border border-[var(--tadbir-control-border)] hover:border-[var(--tadbir-control-border-hover)] text-[12px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:border-[var(--tadbir-focus-ring)] focus:ring-[3px] focus:ring-[var(--tadbir-focus-ring)]/16 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Scrollable Accounts & Workspaces list */}
                <div className="max-h-[380px] overflow-y-auto sidebar-scroll p-2 space-y-3 bg-slate-100/45 dark:bg-slate-900/35">
                  {/* Personal Account Section */}
                  {(!q || personalWorkspaces.length > 0) && (
                    <div className="space-y-1">
                      <div className="px-2 py-1 flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <User className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)] shrink-0" />
                          <span className="text-[11px] font-bold text-[var(--tadbir-text-secondary)] truncate">
                            حساب شخصی ({user.fullName})
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            title="مدیریت اشتراک و سهمیه فضای شخصی"
                            aria-label="مدیریت اشتراک فضای شخصی"
                            onClick={() => handleManagePersonalAccount('/billing')}
                            className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)] hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer tabular-nums"
                          >
                            {personalSub?.planName ?? 'رایگان شخصی'} ·{' '}
                            {toPersianDigits(personalUsage.workspacesUsed)}/
                            {toPersianDigits(personalUsage.limits.workspaces)}
                          </button>
                          <button
                            type="button"
                            title="مدیریت حساب و فضای کاری شخصی"
                            aria-label="مدیریت فضای کاری شخصی"
                            onClick={() => handleManagePersonalAccount('/personal')}
                            className={`h-7 px-2 rounded-lg flex items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                              location.pathname === '/personal' || location.pathname.startsWith('/billing')
                                ? 'bg-[var(--tadbir-primary)] text-white'
                                : 'text-[#475569] dark:text-slate-300 hover:text-[#2563EB] hover:bg-white dark:hover:bg-white/10'
                            }`}
                          >
                            <Settings className="w-3 h-3 shrink-0" />
                            <span>مدیریت</span>
                          </button>
                        </div>
                      </div>

                      {personalWorkspaces.map((ws) => {
                        const isActive =
                          currentEnvironment === 'workspace' && ws.id === activeWorkspace.id;
                        return (
                          <button
                            key={ws.id}
                            type="button"
                            onClick={() => handleSelectWorkspace(ws)}
                            className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-[14px] text-right transition-all duration-150 cursor-pointer ${
                              isActive
                                ? 'bg-white dark:bg-slate-800/95 text-[var(--tadbir-primary-text)] shadow-[0_4px_14px_-6px_rgba(15,23,42,0.14),0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-[var(--tadbir-primary-border)]'
                                : 'text-[var(--tadbir-text-primary)] hover:bg-white dark:hover:bg-slate-800/85 hover:shadow-[0_3px_10px_-6px_rgba(15,23,42,0.12)]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                style={
                                  isActive
                                    ? {
                                        backgroundImage:
                                          'linear-gradient(135deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
                                      }
                                    : undefined
                                }
                                className={`w-7.5 h-7.5 rounded-xl flex items-center justify-center shrink-0 ${
                                  isActive
                                    ? 'text-white shadow-xs'
                                    : 'bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)]'
                                }`}
                              >
                                <WorkspaceIcon iconKey={ws.iconKey} className="w-3.5 h-3.5" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-[12.5px] font-semibold truncate">{ws.name}</p>
                                <p className="text-[10.5px] text-[var(--tadbir-text-muted)] truncate tabular-nums">
                                  {toPersianDigits(ws.activatedModuleKeys.length)} ماژول فعال ·{' '}
                                  {toPersianDigits(ws.entitledModuleKeys.length)} مجاز
                                </p>
                              </div>
                            </div>
                            {isActive && (
                              <Check className="w-4 h-4 text-[var(--tadbir-primary-text)] shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Organizations Sections */}
                  {orgGroups.map(({ org, sub, usage, wsList, orgMatches }) => {
                    if (q && !orgMatches && wsList.length === 0) return null;
                    const isOrgShellActive =
                      currentEnvironment === 'organization' && activeOrganization?.id === org.id;
                    return (
                      <div
                        key={org.id}
                        className="space-y-1 pt-2 border-t border-[#EDF1F8] dark:border-slate-800"
                      >
                        <div className="px-2 py-1 flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Building2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                            <span className="text-[11px] font-bold text-[#475569] dark:text-slate-300 truncate">
                              {org.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className={`text-[10px] font-medium px-1.5 py-0.5 rounded-md tabular-nums ${
                                usage.isAnyOverQuota
                                  ? 'bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                  : 'bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300'
                              }`}
                            >
                              {sub?.planName ?? org.subscriptionPlanName} ·{' '}
                              {toPersianDigits(usage.workspacesUsed)}/
                              {toPersianDigits(usage.limits.workspaces)}
                            </span>
                            <button
                              type="button"
                              title={`مدیریت سازمان ${org.name}`}
                              aria-label={`مدیریت سازمان ${org.name}`}
                              onClick={() => handleSelectOrganization(org.id)}
                              className={`h-7 px-2 rounded-lg flex items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                                isOrgShellActive
                                  ? 'bg-indigo-600 text-white'
                                  : 'text-[#475569] dark:text-slate-300 hover:text-[#2563EB] hover:bg-[#EFF4FD] dark:hover:bg-white/10'
                              }`}
                            >
                              <Settings className="w-3 h-3 shrink-0" />
                              <span>مدیریت</span>
                            </button>
                          </div>
                        </div>

                        {wsList.map((ws) => {
                          const isActive =
                            currentEnvironment === 'workspace' && ws.id === activeWorkspace.id;
                          const wsOver = ws.status === 'read_only_over_quota';
                          return (
                            <button
                              key={ws.id}
                              type="button"
                              onClick={() => handleSelectWorkspace(ws)}
                              className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-[14px] text-right transition-all duration-150 cursor-pointer ${
                                isActive
                                  ? 'bg-white dark:bg-slate-800/95 text-[var(--tadbir-primary-text)] shadow-[0_4px_14px_-6px_rgba(15,23,42,0.14),0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-[var(--tadbir-primary-border)]'
                                  : 'text-[var(--tadbir-text-primary)] hover:bg-white dark:hover:bg-slate-800/85 hover:shadow-[0_3px_10px_-6px_rgba(15,23,42,0.12)]'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  style={
                                    isActive
                                      ? {
                                          backgroundImage:
                                            'linear-gradient(135deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
                                        }
                                      : undefined
                                  }
                                  className={`w-7.5 h-7.5 rounded-xl flex items-center justify-center shrink-0 ${
                                    isActive
                                      ? 'text-white shadow-xs'
                                      : wsOver
                                        ? 'bg-amber-50 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300'
                                        : 'bg-indigo-50/85 dark:bg-indigo-500/18 text-indigo-600 dark:text-indigo-300'
                                  }`}
                                >
                                  <WorkspaceIcon iconKey={ws.iconKey} className="w-3.5 h-3.5" />
                                </span>
                                <div className="min-w-0">
                                  <p className="text-[12.5px] font-semibold truncate flex items-center gap-1.5">
                                    <span className="truncate">{ws.name}</span>
                                    {wsOver && (
                                      <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" />
                                    )}
                                  </p>
                                  <p className="text-[10.5px] text-[var(--tadbir-text-muted)] truncate tabular-nums">
                                    {ws.myWorkspaceRoleTitle} ·{' '}
                                    {toPersianDigits(ws.activatedModuleKeys.length)} ماژول فعال
                                  </p>
                                </div>
                              </div>
                              {isActive && (
                                <Check className="w-4 h-4 text-[var(--tadbir-primary-text)] shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>

                {/* Footer Quick Actions */}
                <div className="p-2 bg-[var(--tadbir-glass-subtle)] border-t border-[var(--tadbir-border-subtle)] grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      closePopover(false);
                      setWsOwnerChoice(
                        activeWorkspace.ownerType === 'organization'
                          ? `org:${activeWorkspace.ownerId}`
                          : 'personal'
                      );
                      setWsError(null);
                      setCreateWsOpen(true);
                    }}
                    className="h-8.5 px-2.5 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-secondary-border)] hover:bg-[var(--tadbir-surface-hover)] text-[11.5px] font-medium text-[var(--tadbir-text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                    <span>فضای کاری جدید</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closePopover(false);
                      setOrgError(null);
                      setCreateOrgOpen(true);
                    }}
                    className="h-8.5 px-2.5 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-secondary-border)] hover:bg-[var(--tadbir-surface-hover)] text-[11.5px] font-medium text-[var(--tadbir-text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5 text-[var(--tadbir-pending-icon)]" />
                    <span>سازمان جدید</span>
                  </button>
                </div>

                {canAccessPlatform && (
                  <div className="px-2 pb-2 bg-[var(--tadbir-glass-subtle)]">
                    <button
                      type="button"
                      onClick={handleSelectPlatform}
                      className={`w-full h-9 px-3 rounded-[12px] text-[12px] font-semibold flex items-center justify-between gap-1.5 transition-all cursor-pointer ${
                        currentEnvironment === 'platform'
                          ? 'bg-white dark:bg-slate-800/95 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-300 dark:ring-indigo-500/40 shadow-xs'
                          : 'text-indigo-700 dark:text-indigo-300 bg-indigo-50/80 dark:bg-indigo-500/15 hover:bg-white dark:hover:bg-slate-800/90 hover:shadow-xs'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>کنسول مدیریت پلتفرم</span>
                      </span>
                      {currentEnvironment === 'platform' && <Check className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggleOpen}
        aria-label="تغییر محیط عملیاتی، سازمان یا فضای کاری فعال"
        aria-expanded={open}
        aria-haspopup="dialog"
        title={
          collapsed
            ? `${triggerTitle} (${triggerSubtitleLeft})`
            : 'تغییر محیط عملیاتی، سازمان یا فضای کاری فعال'
        }
        className={`w-full flex items-center gap-2.5 rounded-2xl transition-all duration-150 cursor-pointer text-right ${
          collapsed
            ? open
              ? 'justify-center p-1 bg-white dark:bg-slate-800/95 shadow-xs'
              : 'justify-center p-1 hover:bg-white dark:hover:bg-slate-800/85'
            : open
              ? 'px-2.5 py-2 bg-white dark:bg-slate-800/95 shadow-[0_3px_10px_-5px_rgba(15,23,42,0.12)]'
              : 'px-2.5 py-2 hover:bg-white dark:hover:bg-slate-800/85 hover:shadow-[0_3px_10px_-6px_rgba(15,23,42,0.10)]'
        }`}
      >
        <span
          className={`w-9.5 h-9.5 rounded-2xl text-white flex items-center justify-center shrink-0 relative ${emblemClasses}`}
        >
          {currentEnvironment === 'platform' ? (
            <ShieldCheck className="w-4.5 h-4.5" />
          ) : currentEnvironment === 'organization' ? (
            <Building2 className="w-4.5 h-4.5" />
          ) : (
            <WorkspaceIcon iconKey={activeWorkspace.iconKey} className="w-4.5 h-4.5" />
          )}
          {isOverQuota && (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-white dark:ring-[#111B31]"
            />
          )}
        </span>

        {!collapsed && (
          <>
            <div className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-bold text-[#0F172A] dark:text-white tracking-tight truncate">
                {triggerTitle}
              </span>
              <span className="flex items-center gap-1 text-[10.5px] text-[#64748B] dark:text-blue-200/75 truncate mt-0.5">
                <span className="truncate">{triggerSubtitleLeft}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#2563EB] dark:text-blue-300 font-medium shrink-0">
                  {triggerSubtitleRight}
                </span>
              </span>
            </div>
            <ChevronsUpDown className="w-4 h-4 text-[#64748B] dark:text-slate-400 shrink-0" />
          </>
        )}
      </button>

      {popoverPortal}

      {/* Quick Create Workspace Modal */}
      <Modal
        open={createWsOpen}
        onClose={() => setCreateWsOpen(false)}
        title="ایجاد فضای کاری جدید"
        subtitle="فضای کاری جدید سهمیه و ماژول‌های مجاز خود را از اشتراک مالک (حساب شخصی یا سازمان) به ارث می‌برد."
        size="md"
      >
        <form onSubmit={handleCreateWsSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="switcher-ws-owner" className="block text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">
              مالک فضای کاری (حساب شخصی یا سازمان)
            </label>
            <select
              id="switcher-ws-owner"
              value={wsOwnerChoice}
              onChange={(e) => {
                setWsOwnerChoice(e.target.value);
                setWsError(null);
              }}
              className="w-full h-10 px-3 rounded-xl bg-[var(--tadbir-control-bg)] border border-[var(--tadbir-control-border)] hover:border-[var(--tadbir-control-border-hover)] text-[13px] text-[var(--tadbir-text-primary)] focus:border-[var(--tadbir-focus-ring)] focus:ring-[3px] focus:ring-[var(--tadbir-focus-ring)]/16 focus:outline-none"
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
            className={`rounded-xl p-3 text-[12px] border flex items-start justify-between gap-3 ${
              !selectedOwnerQuota.canCreateWorkspace
                ? 'bg-[var(--tadbir-error-bg)] border-[var(--tadbir-error-border)] text-[var(--tadbir-error-fg)]'
                : 'bg-[var(--tadbir-glass-subtle)] border-[var(--tadbir-border-subtle)] text-[var(--tadbir-text-secondary)]'
            }`}
          >
            <div>
              <p className="font-semibold">
                سهمیه فضاهای کاری:{' '}
                <span className="tabular-nums">
                  {toPersianDigits(selectedOwnerQuota.workspacesUsed)} از{' '}
                  {toPersianDigits(selectedOwnerQuota.limits.workspaces)}
                </span>
              </p>
              {!selectedOwnerQuota.canCreateWorkspace && (
                <p className="mt-1 text-[11.5px] opacity-90">
                  {selectedOwnerQuota.isAnyOverQuota
                    ? 'مصرف این مالک بیش از سهمیه طرح فعلی است؛ برای ساخت فضای جدید ابتدا طرح را ارتقا دهید.'
                    : 'سقف فضاهای کاری در طرح فعلی تکمیل شده است.'}
                </p>
              )}
            </div>
            {!selectedOwnerQuota.canCreateWorkspace && (
              <Button
                variant="subtle"
                size="sm"
                icon={<CreditCard className="w-3.5 h-3.5" />}
                onClick={() => {
                  setCreateWsOpen(false);
                  navigate(
                    wsOwnerChoice === 'personal'
                      ? '/billing/plans'
                      : `/organizations/${wsOwnerChoice.replace('org:', '')}/billing/plans`
                  );
                }}
              >
                ارتقای طرح
              </Button>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="switcher-ws-name" className="block text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">
              نام فضای کاری <span className="text-[var(--tadbir-error-fg)]">*</span>
            </label>
            <input
              id="switcher-ws-name"
              type="text"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              placeholder="مثلاً: تیم بازاریابی و محتوا"
              className="w-full h-10 px-3 rounded-xl bg-[var(--tadbir-control-bg)] border border-[var(--tadbir-control-border)] hover:border-[var(--tadbir-control-border-hover)] text-[13px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:border-[var(--tadbir-focus-ring)] focus:ring-[3px] focus:ring-[var(--tadbir-focus-ring)]/16 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="switcher-ws-desc" className="block text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">
              توضیحات کوتاه
            </label>
            <textarea
              id="switcher-ws-desc"
              rows={2}
              value={wsDesc}
              onChange={(e) => setWsDesc(e.target.value)}
              placeholder="هدف، تیم و نوع فعالیت این فضای کاری..."
              className="w-full p-3 rounded-xl bg-[var(--tadbir-control-bg)] border border-[var(--tadbir-control-border)] hover:border-[var(--tadbir-control-border-hover)] text-[13px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:border-[var(--tadbir-focus-ring)] focus:ring-[3px] focus:ring-[var(--tadbir-focus-ring)]/16 focus:outline-none"
            />
          </div>

          {wsError && (
            <p className="text-[12px] text-[var(--tadbir-error-fg)] bg-[var(--tadbir-error-bg)] border border-[var(--tadbir-error-border)] px-3 py-2 rounded-xl">
              {wsError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateWsOpen(false)}>
              انصراف
            </Button>
            <Button
              variant="primary"
              type="submit"
              disabled={!selectedOwnerQuota.canCreateWorkspace}
              icon={<Plus className="w-4 h-4" />}
            >
              ایجاد و ورود به فضا
            </Button>
          </div>
        </form>
      </Modal>

      {/* Quick Create Organization Modal */}
      <Modal
        open={createOrgOpen}
        onClose={() => setCreateOrgOpen(false)}
        title="ایجاد سازمان جدید"
        subtitle="سازمان جدید با مالکیت، اشتراک، اعضا و فضای کاری مستقل روی طرح رایگان سازمانی ایجاد می‌شود."
        size="md"
      >
        <form onSubmit={handleCreateOrgSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="switcher-org-name" className="block text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">
              نام سازمان <span className="text-[var(--tadbir-error-fg)]">*</span>
            </label>
            <input
              id="switcher-org-name"
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="مثلاً: گروه مهندسی آرمان"
              className="w-full h-10 px-3 rounded-xl bg-[var(--tadbir-control-bg)] border border-[var(--tadbir-control-border)] hover:border-[var(--tadbir-control-border-hover)] text-[13px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:border-[var(--tadbir-focus-ring)] focus:ring-[3px] focus:ring-[var(--tadbir-focus-ring)]/16 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="switcher-org-slug" className="block text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">
              شناسه یکتا (Slug) <span className="text-[var(--tadbir-error-fg)]">*</span>
            </label>
            <input
              id="switcher-org-slug"
              type="text"
              dir="ltr"
              value={orgSlug}
              onChange={(e) => setOrgSlug(e.target.value)}
              placeholder="arman-group"
              className="w-full h-10 px-3 rounded-xl bg-[var(--tadbir-control-bg)] border border-[var(--tadbir-control-border)] hover:border-[var(--tadbir-control-border-hover)] text-[13px] font-mono text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:border-[var(--tadbir-focus-ring)] focus:ring-[3px] focus:ring-[var(--tadbir-focus-ring)]/16 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="switcher-org-desc" className="block text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">
              توضیحات کوتاه
            </label>
            <textarea
              id="switcher-org-desc"
              rows={2}
              value={orgDesc}
              onChange={(e) => setOrgDesc(e.target.value)}
              placeholder="معرفی کوتاه سازمان..."
              className="w-full p-3 rounded-xl bg-[var(--tadbir-control-bg)] border border-[var(--tadbir-control-border)] hover:border-[var(--tadbir-control-border-hover)] text-[13px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:border-[var(--tadbir-focus-ring)] focus:ring-[3px] focus:ring-[var(--tadbir-focus-ring)]/16 focus:outline-none"
            />
          </div>

          {orgError && (
            <p className="text-[12px] text-[var(--tadbir-error-fg)] bg-[var(--tadbir-error-bg)] border border-[var(--tadbir-error-border)] px-3 py-2 rounded-xl">
              {orgError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOrgOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" type="submit" icon={<Building2 className="w-4 h-4" />}>
              ایجاد سازمان
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
