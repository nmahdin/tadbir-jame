import {
  BillingOwnerType,
  ModuleLifecycleState,
  OperationalShell,
  OrderRecord,
  Organization,
  OrganizationInvitation,
  OrganizationMember,
  PaymentAttempt,
  PermissionScope,
  RegisteredModule,
  ResourceQuotaMetric,
  SubscriptionRecord,
  SupportTicket,
  SystemMessage,
  Workspace,
} from '../types';

export const FREE_PLAN_LIMITS: Record<
  BillingOwnerType,
  { workspaces: number; members: number; activeProjects: number; storageMb: number }
> = {
  personal: {
    workspaces: 1,
    members: 1,
    activeProjects: 3,
    storageMb: 100,
  },
  organization: {
    workspaces: 1,
    members: 3,
    activeProjects: 5,
    storageMb: 100,
  },
};

export const GRACE_PERIOD_DAYS = 7;
export const QUOTE_DEFAULT_EXPIRY_MINUTES = 30;
export const ORDER_REVIEW_EXPIRY_DAYS = 7;

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function formatToman(amount: number): string {
  const safe = Math.trunc(Number.isFinite(amount) ? amount : 0);
  const formatted = Math.abs(safe).toLocaleString('en-US').replace(/,/g, '٬');
  const signed = safe < 0 ? `−${formatted}` : formatted;
  return `${toPersianDigits(signed)} تومان`;
}

/**
 * Resolves which of the exact three approved operational shells owns a given pathname.
 * Personal account routes use the Workspace shell (personal accounts are NOT a fourth shell).
 */
export function resolveShellFromRoute(pathname: string): OperationalShell {
  const clean = pathname.trim() || '/';
  if (clean === '/platform' || clean.startsWith('/platform/')) {
    return 'platform';
  }
  if (clean === '/organizations' || clean.startsWith('/organizations/')) {
    return 'organization';
  }
  return 'workspace';
}

/**
 * Scope-aware permission presentation helper.
 * Never treats a role title/name string as proof of backend authorization.
 */
export function hasVerifiedPermission(
  effectivePermissions: readonly string[],
  expectedScope: PermissionScope,
  permissionKey: string
): boolean {
  if (!permissionKey.startsWith(`${expectedScope}.`)) {
    return false;
  }
  return effectivePermissions.includes(permissionKey);
}

/**
 * Validates and plans an environment/context switch, ensuring cross-organization
 * cache invalidation and graceful handling of removed/revoked memberships.
 */
export interface ContextSwitchResult {
  allowed: boolean;
  targetShell: OperationalShell;
  redirectPath: string;
  invalidateOwnerCaches: boolean;
  reason?: string;
}

export function evaluateContextSwitch(params: {
  targetShell: OperationalShell;
  targetOrganizationId?: string;
  targetWorkspaceId?: string;
  organizations: readonly Organization[];
  workspaces: readonly Workspace[];
  platformPermissions: readonly string[];
}): ContextSwitchResult {
  const {
    targetShell,
    targetOrganizationId,
    targetWorkspaceId,
    organizations,
    workspaces,
    platformPermissions,
  } = params;

  if (targetShell === 'platform') {
    const hasPlatformAccess = platformPermissions.some((p) => p.startsWith('platform.'));
    if (!hasPlatformAccess) {
      return {
        allowed: false,
        targetShell: 'workspace',
        redirectPath: '/',
        invalidateOwnerCaches: false,
        reason: 'دسترسی به محیط مدیریت پلتفرم برای این حساب تأیید نشده است.',
      };
    }
    return {
      allowed: true,
      targetShell: 'platform',
      redirectPath: '/platform',
      invalidateOwnerCaches: true,
    };
  }

  if (targetShell === 'organization') {
    if (!targetOrganizationId) {
      return {
        allowed: true,
        targetShell: 'organization',
        redirectPath: '/organizations',
        invalidateOwnerCaches: true,
      };
    }
    const org = organizations.find((o) => o.id === targetOrganizationId);
    if (!org || org.status === 'suspended') {
      return {
        allowed: false,
        targetShell: 'organization',
        redirectPath: '/organizations',
        invalidateOwnerCaches: true,
        reason: org
          ? 'وضعیت این سازمان تعلیق شده است.'
          : 'عضویت شما در این سازمان لغو شده یا دسترسی وجود ندارد.',
      };
    }
    return {
      allowed: true,
      targetShell: 'organization',
      redirectPath: `/organizations/${org.id}`,
      invalidateOwnerCaches: true,
    };
  }

  // Workspace shell (personal or org-owned)
  if (targetWorkspaceId) {
    const ws = workspaces.find((w) => w.id === targetWorkspaceId);
    if (!ws) {
      return {
        allowed: false,
        targetShell: 'workspace',
        redirectPath: '/workspaces',
        invalidateOwnerCaches: true,
        reason: 'دسترسی به فضای کاری انتخاب‌شده وجود ندارد یا عضویت شما حذف شده است.',
      };
    }
    return {
      allowed: true,
      targetShell: 'workspace',
      redirectPath: `/workspaces/${ws.id}`,
      invalidateOwnerCaches: true,
    };
  }

  return {
    allowed: true,
    targetShell: 'workspace',
    redirectPath: '/',
    invalidateOwnerCaches: true,
  };
}

/**
 * Evaluates resource quota status while strictly preserving unknown (null) usage
 * without fabricating numbers, and blocking new allocations when over quota.
 */
export interface QuotaEvaluation {
  known: boolean;
  used: number | null;
  limit: number;
  remaining: number | null;
  percentUsed: number | null;
  isAtLimit: boolean;
  isOverQuota: boolean;
  canAllocateMore: boolean;
}

export function evaluateQuotaMetric(metric: ResourceQuotaMetric): QuotaEvaluation {
  if (metric.used === null || !Number.isFinite(metric.used)) {
    return {
      known: false,
      used: null,
      limit: metric.limit,
      remaining: null,
      percentUsed: null,
      isAtLimit: false,
      isOverQuota: false,
      canAllocateMore: false,
    };
  }
  const remaining = Math.max(0, metric.limit - metric.used);
  const percentUsed = metric.limit > 0 ? Math.min(100, Math.round((metric.used / metric.limit) * 100)) : 100;
  const isOverQuota = metric.used > metric.limit;
  const isAtLimit = metric.used >= metric.limit;
  return {
    known: true,
    used: metric.used,
    limit: metric.limit,
    remaining,
    percentUsed,
    isAtLimit,
    isOverQuota,
    canAllocateMore: !isAtLimit,
  };
}

/**
 * Resolves exact lifecycle state of one of the 22 registered modules in a workspace.
 * Strictly separates Registered, Entitled, Activated, Not Entitled, Not Available, and Permission Denied.
 */
export function resolveModuleLifecycleState(params: {
  module: RegisteredModule;
  workspace: Workspace;
  canManageModules: boolean;
}): {
  state: ModuleLifecycleState;
  canToggleActivation: boolean;
  statusLabelFa: string;
} {
  const { module, workspace, canManageModules } = params;
  const isEntitled = workspace.entitledModuleKeys.includes(module.key);
  const isActivated = workspace.activatedModuleKeys.includes(module.key);
  const hasModulePermission = workspace.myWorkspacePermissions.includes(module.requiredPermission);

  if (!module.backendActivationSupported && !isActivated && !isEntitled) {
    return {
      state: 'not_available',
      canToggleActivation: false,
      statusLabelFa: 'در دسترس نیست',
    };
  }

  if (!isEntitled) {
    return {
      state: 'not_entitled',
      canToggleActivation: false,
      statusLabelFa: 'خارج از اشتراک',
    };
  }

  if (!hasModulePermission && !canManageModules) {
    return {
      state: 'permission_denied',
      canToggleActivation: false,
      statusLabelFa: 'عدم مجوز دسترسی',
    };
  }

  if (isActivated) {
    return {
      state: 'activated',
      canToggleActivation: canManageModules && module.backendActivationSupported,
      statusLabelFa: 'فعال در فضای کاری',
    };
  }

  return {
    state: 'entitled',
    canToggleActivation: canManageModules && module.backendActivationSupported,
    statusLabelFa: 'مجاز در اشتراک (غیرفعال)',
  };
}

/**
 * Validates organization member invitations before sending to backend.
 */
export interface InvitationValidationResult {
  valid: boolean;
  code?: 'INVALID_EMAIL' | 'EXISTING_MEMBER' | 'DUPLICATE_PENDING' | 'QUOTA_EXCEEDED' | 'UNAUTHORIZED';
  message?: string;
}

export function validateOrganizationInvitation(params: {
  email: string;
  canInvite: boolean;
  members: readonly OrganizationMember[];
  invitations: readonly OrganizationInvitation[];
  memberLimit: number;
}): InvitationValidationResult {
  const { email, canInvite, members, invitations, memberLimit } = params;
  if (!canInvite) {
    return {
      valid: false,
      code: 'UNAUTHORIZED',
      message: 'مجوز دعوت عضو جدید برای نقش فعلی شما در این سازمان ثبت نشده است.',
    };
  }

  const normalized = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!normalized || !emailRegex.test(normalized)) {
    return {
      valid: false,
      code: 'INVALID_EMAIL',
      message: 'فرمت نشانی ایمیل واردشده معتبر نیست.',
    };
  }

  const activeMembers = members.filter((m) => m.status === 'active');
  if (activeMembers.some((m) => m.email.toLowerCase() === normalized)) {
    return {
      valid: false,
      code: 'EXISTING_MEMBER',
      message: 'این کاربر هم‌اکنون عضو فعال این سازمان است.',
    };
  }

  const pendingInvites = invitations.filter((i) => i.status === 'pending');
  if (pendingInvites.some((i) => i.email.toLowerCase() === normalized)) {
    return {
      valid: false,
      code: 'DUPLICATE_PENDING',
      message: 'برای این ایمیل قبلاً یک دعوت‌نامه در انتظار پاسخ ارسال شده است.',
    };
  }

  if (activeMembers.length + pendingInvites.length >= memberLimit) {
    return {
      valid: false,
      code: 'QUOTA_EXCEEDED',
      message: `ظرفیت اعضای مجاز اشتراک فعلی (${toPersianDigits(memberLimit)} نفر) تکمیل شده است. برای افزودن عضو جدید، ارتقای اشتراک لازم است.`,
    };
  }

  return { valid: true };
}

/**
 * Ensures the sole eligible organization owner cannot be removed or self-demoted accidentally.
 */
export function canRemoveOrganizationMember(
  targetMember: OrganizationMember,
  allMembers: readonly OrganizationMember[]
): { allowed: boolean; reason?: string } {
  if (!targetMember.isOwner) {
    return { allowed: true };
  }
  const activeOwners = allMembers.filter((m) => m.isOwner && m.status === 'active');
  if (activeOwners.length <= 1) {
    return {
      allowed: false,
      reason: 'امکان حذف تنها مالک فعال سازمان وجود ندارد. ابتدا مالکیت را به عضو دیگری منتقل کنید.',
    };
  }
  return { allowed: true };
}

/**
 * Evaluates payment state strictly from Backend verification, never inferring success from URL redirect params.
 */
export function evaluatePaymentPresentation(attempt: PaymentAttempt): {
  isPaidConfirmed: boolean;
  tone: 'success' | 'warning' | 'danger' | 'neutral';
  labelFa: string;
  explanationFa: string;
  canRetry: boolean;
} {
  if (attempt.status === 'verified_success' && attempt.backendVerified) {
    return {
      isPaidConfirmed: true,
      tone: 'success',
      labelFa: 'پرداخت تأییدشده توسط سرور',
      explanationFa: 'تراکنش توسط سرور تأیید و اشتراک بر اساس پاسخ رسمی بک‌اند ثبت شده است.',
      canRetry: false,
    };
  }
  if (attempt.status === 'pending' || attempt.status === 'initiated') {
    return {
      isPaidConfirmed: false,
      tone: 'warning',
      labelFa: 'در انتظار استعلام و تأیید سرور',
      explanationFa:
        'بازگشت از درگاه به‌تنهایی به معنای موفقیت پرداخت نیست. تا زمان تأیید نهایی سرور، اشتراک فعال نمی‌شود.',
      canRetry: false,
    };
  }
  if (attempt.status === 'failed') {
    return {
      isPaidConfirmed: false,
      tone: 'danger',
      labelFa: 'پرداخت ناموفق',
      explanationFa: attempt.failureReason ?? 'تراکنش توسط درگاه یا سرور ناموفق اعلام شد.',
      canRetry: attempt.retryAllowed,
    };
  }
  return {
    isPaidConfirmed: false,
    tone: 'neutral',
    labelFa: 'وضعیت نامشخص (نیازمند استعلام مجدد)',
    explanationFa: 'پاسخ قطعی از سرور دریافت نشده است. لطفاً وضعیت پرداخت را مجدداً استعلام بگیرید.',
    canRetry: attempt.retryAllowed,
  };
}

/**
 * Evaluates subscription lifecycle display rules according to approved TADBIR business rules.
 */
export function evaluateSubscriptionPolicyNotices(sub: SubscriptionRecord): string[] {
  const notices: string[] = [];
  if (sub.planTier !== 'free') {
    notices.push('تمدید اشتراک‌های پولی به‌صورت دستی انجام می‌شود و تمدید خودکار فعال نیست.');
  }
  if (sub.earlyRenewalAvailable) {
    notices.push('تمدید پیش از موعد، مدت دوره جدید را به انتهای دوره فعال فعلی اضافه می‌کند.');
  }
  if (sub.status === 'grace_period') {
    notices.push(
      `اشتراک در دوره تنفس ${toPersianDigits(GRACE_PERIOD_DAYS)} روزه قرار دارد؛ در صورت عدم تمدید، به طرح رایگان منتقل می‌شود.`
    );
  }
  if (sub.scheduledDowngradePlanName && sub.scheduledDowngradeEffectiveJalali) {
    notices.push(
      `کاهش طرح به «${sub.scheduledDowngradePlanName}» برای پایان دوره فعلی (${sub.scheduledDowngradeEffectiveJalali}) زمان‌بندی شده است.`
    );
  }
  if (sub.isOverQuota) {
    notices.push(
      'مصرف فعلی بالاتر از سهمیه طرح است. داده‌های موجود شما حفظ می‌شوند و حذف نخواهند شد، اما ایجاد منابع جدید تا زمان ارتقا یا آزادسازی سهمیه محدود است.'
    );
  }
  return notices;
}

/**
 * Checks whether an Order is still valid for payment or review.
 */
export function isOrderActionable(order: OrderRecord, nowMs: number): {
  expired: boolean;
  canPay: boolean;
  canCancel: boolean;
} {
  const expiryMs = Date.parse(order.reviewExpiresAtIso);
  const expired = order.status === 'expired' || (Number.isFinite(expiryMs) && nowMs > expiryMs && order.status !== 'paid');
  return {
    expired,
    canPay: !expired && order.status === 'ready_for_payment',
    canCancel: !expired && order.canCancel && (order.status === 'pending_review' || order.status === 'ready_for_payment'),
  };
}

/**
 * System Message (SYS-MSG) state helper distinguishing Read vs Explicit Acknowledgment.
 */
export function getSystemMessageReceiptState(msg: SystemMessage): {
  state: 'unread' | 'read_only' | 'acknowledged';
  labelFa: string;
} {
  if (msg.acknowledgedAtJalali) {
    return { state: 'acknowledged', labelFa: 'خوانده و تأییدشده' };
  }
  if (msg.readAtJalali) {
    return {
      state: 'read_only',
      labelFa: msg.requiresAcknowledgment ? 'خوانده‌شده (در انتظار تأیید رسمی)' : 'خوانده‌شده',
    };
  }
  return { state: 'unread', labelFa: 'خوانده‌نشده' };
}

/**
 * Platform Support (SUP) authorization helper for agent actions.
 */
export function evaluateSupportAgentActions(
  ticket: SupportTicket,
  platformPermissions: readonly string[]
): {
  canClaimUnassigned: boolean;
  canManagerReassign: boolean;
  canReplyCustomer: boolean;
  canAddStaffNote: boolean;
  canChangeStatus: boolean;
} {
  const canOperate = platformPermissions.includes('platform.support.manage');
  const isManager = platformPermissions.includes('platform.support.reassign');
  const isClosed = ticket.status === 'closed';
  return {
    canClaimUnassigned: canOperate && !ticket.assignedAgentId && !isClosed,
    canManagerReassign: isManager && !isClosed,
    canReplyCustomer: canOperate && !isClosed,
    canAddStaffNote: canOperate,
    canChangeStatus: canOperate,
  };
}

/* ==================== Account, Subscription & Workspace Quota Engine ==================== */

export interface PlanLimitsSnapshot {
  workspaces: number;
  members: number;
  activeProjects: number;
  storageMb: number;
  entitledModuleKeys: string[];
}

export function getPlanLimitsForSubscription(
  sub: SubscriptionRecord | undefined,
  ownerType: BillingOwnerType,
  plans: readonly import('../types').PlanCatalogItem[]
): PlanLimitsSnapshot {
  const matchedPlan = sub ? plans.find((p) => p.code === sub.planCode) : undefined;
  if (matchedPlan) {
    return {
      workspaces: matchedPlan.limits.workspaces,
      members: matchedPlan.limits.members,
      activeProjects: matchedPlan.limits.activeProjects,
      storageMb: matchedPlan.limits.storageMb,
      entitledModuleKeys: [...matchedPlan.entitledModuleKeys],
    };
  }
  const fallback = FREE_PLAN_LIMITS[ownerType];
  return {
    ...fallback,
    entitledModuleKeys:
      ownerType === 'personal'
        ? ['projects', 'tasks', 'calendar', 'notes', 'goals', 'habits']
        : ['projects', 'tasks', 'calendar', 'notes'],
  };
}

export interface OwnerUsageSummary {
  ownerType: BillingOwnerType;
  ownerId: string;
  limits: PlanLimitsSnapshot;
  workspacesUsed: number;
  membersUsed: number;
  projectsUsed: number;
  storageUsedMb: number;
  metrics: ResourceQuotaMetric[];
  canCreateWorkspace: boolean;
  isAnyAtLimit: boolean;
  isAnyOverQuota: boolean;
}

export function computeOwnerUsageSummary(params: {
  ownerType: BillingOwnerType;
  ownerId: string;
  workspaces: readonly Workspace[];
  orgMembers: readonly OrganizationMember[];
  subscription: SubscriptionRecord | undefined;
  plans: readonly import('../types').PlanCatalogItem[];
}): OwnerUsageSummary {
  const { ownerType, ownerId, workspaces, orgMembers, subscription, plans } = params;
  const limits = getPlanLimitsForSubscription(subscription, ownerType, plans);
  const ownedWorkspaces = workspaces.filter(
    (w) => w.ownerType === ownerType && w.ownerId === ownerId && w.status !== 'archived'
  );

  const workspacesUsed = ownedWorkspaces.length;
  const membersUsed =
    ownerType === 'personal'
      ? 1
      : orgMembers.filter((m) => m.organizationId === ownerId && m.status === 'active').length;
  const projectsUsed = ownedWorkspaces.reduce((acc, w) => acc + (w.activeProjectsCount ?? 0), 0);
  const storageUsedMb = ownedWorkspaces.reduce((acc, w) => acc + (w.storageUsedMb ?? 0), 0);

  const metrics: ResourceQuotaMetric[] = [
    { key: 'workspaces', label: 'فضاهای کاری', unit: 'فضا', used: workspacesUsed, limit: limits.workspaces },
    { key: 'members', label: 'اعضای فعال', unit: 'نفر', used: membersUsed, limit: limits.members },
    { key: 'active_projects', label: 'پروژه‌های فعال', unit: 'پروژه', used: projectsUsed, limit: limits.activeProjects },
    { key: 'storage_mb', label: 'فضای ذخیره‌سازی', unit: 'مگابایت', used: storageUsedMb, limit: limits.storageMb },
  ];

  const evals = metrics.map(evaluateQuotaMetric);
  const isAnyAtLimit = evals.some((e) => e.isAtLimit);
  const isAnyOverQuota = evals.some((e) => e.isOverQuota);

  return {
    ownerType,
    ownerId,
    limits,
    workspacesUsed,
    membersUsed,
    projectsUsed,
    storageUsedMb,
    metrics,
    canCreateWorkspace: workspacesUsed < limits.workspaces && !isAnyOverQuota,
    isAnyAtLimit,
    isAnyOverQuota,
  };
}

/**
 * Finds the lowest published plan for a given ownerType that entitles a specific moduleKey.
 */
export function getMinimumPlanForModule(
  moduleKey: string,
  ownerType: BillingOwnerType,
  plans: readonly import('../types').PlanCatalogItem[]
): { planCode: string; planName: string; monthlyPriceToman: number } | null {
  const publishedMatching = plans
    .filter(
      (p) =>
        p.targetOwner === ownerType &&
        p.versionStatus === 'published' &&
        p.entitledModuleKeys.includes(moduleKey)
    )
    .sort((a, b) => {
      const priceA = a.prices.find((pr) => pr.period === 'monthly')?.priceToman ?? 0;
      const priceB = b.prices.find((pr) => pr.period === 'monthly')?.priceToman ?? 0;
      return priceA - priceB;
    });

  const first = publishedMatching[0];
  if (!first) return null;
  const monthlyPrice = first.prices.find((pr) => pr.period === 'monthly')?.priceToman ?? 0;
  return {
    planCode: first.code,
    planName: first.name,
    monthlyPriceToman: monthlyPrice,
  };
}

export interface WorkspaceModuleBreakdown {
  activated: RegisteredModule[];
  entitledInactive: RegisteredModule[];
  lockedByPlan: RegisteredModule[];
  unavailable: RegisteredModule[];
  permissionDenied: RegisteredModule[];
}

export function computeWorkspaceModuleBreakdown(
  workspace: Workspace,
  registeredModules: readonly RegisteredModule[],
  canManageModules: boolean
): WorkspaceModuleBreakdown {
  const result: WorkspaceModuleBreakdown = {
    activated: [],
    entitledInactive: [],
    lockedByPlan: [],
    unavailable: [],
    permissionDenied: [],
  };

  for (const mod of registeredModules) {
    const lifecycle = resolveModuleLifecycleState({
      module: mod,
      workspace,
      canManageModules,
    });
    if (lifecycle.state === 'activated') result.activated.push(mod);
    else if (lifecycle.state === 'entitled') result.entitledInactive.push(mod);
    else if (lifecycle.state === 'not_entitled') result.lockedByPlan.push(mod);
    else if (lifecycle.state === 'permission_denied') result.permissionDenied.push(mod);
    else result.unavailable.push(mod);
  }

  return result;
}
