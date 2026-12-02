import type {
  FinancialDocument,
  OpsHealthService,
  OpsIncident,
  OrderRecord,
  Organization,
  PlatformSettings,
  PlatformUserRecord,
  ReconciliationFinding,
  SecurityEventItem,
  SubscriptionRecord,
  SupportTicket,
} from '../../core/types';

export type StatusPresentation = {
  label: string;
  tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'pending';
};

export function getOrderStatusPresentation(status: OrderRecord['status']): StatusPresentation {
  switch (status) {
    case 'paid':
      return { label: 'پرداخت‌شده', tone: 'success' };
    case 'ready_for_payment':
      return { label: 'آماده پرداخت', tone: 'info' };
    case 'pending_review':
      return { label: 'در انتظار بررسی', tone: 'warning' };
    case 'cancelled':
      return { label: 'لغوشده', tone: 'neutral' };
    case 'expired':
      return { label: 'منقضی‌شده', tone: 'danger' };
  }
}

export function getSubscriptionStatusPresentation(
  status: SubscriptionRecord['status']
): StatusPresentation {
  switch (status) {
    case 'active':
      return { label: 'فعال', tone: 'success' };
    case 'grace_period':
      return { label: 'دوره تنفس', tone: 'warning' };
    case 'expired':
      return { label: 'منقضی‌شده', tone: 'danger' };
    case 'free':
      return { label: 'رایگان', tone: 'neutral' };
    case 'scheduled_downgrade':
      return { label: 'کاهش پلن زمان‌بندی‌شده', tone: 'pending' };
  }
}

export function getDocumentStatusPresentation(
  status: FinancialDocument['status']
): StatusPresentation {
  switch (status) {
    case 'issued':
      return { label: 'صادرشده', tone: 'success' };
    case 'pending_reconciliation':
      return { label: 'در انتظار تطبیق', tone: 'warning' };
    case 'void':
      return { label: 'باطل‌شده', tone: 'danger' };
  }
}

export function getTicketStatusPresentation(status: SupportTicket['status']): StatusPresentation {
  switch (status) {
    case 'open':
      return { label: 'باز', tone: 'warning' };
    case 'in_progress':
      return { label: 'در حال بررسی', tone: 'info' };
    case 'waiting_customer':
      return { label: 'در انتظار پاسخ کاربر', tone: 'pending' };
    case 'resolved':
      return { label: 'حل‌شده', tone: 'success' };
    case 'closed':
      return { label: 'بسته‌شده', tone: 'neutral' };
  }
}

export function getTicketCategoryLabel(category: SupportTicket['category']): string {
  switch (category) {
    case 'billing':
      return 'مالی و اشتراک';
    case 'access':
      return 'دسترسی و احراز هویت';
    case 'technical':
      return 'فنی و عملکرد';
    case 'workspace':
      return 'فضای کاری و ماژول‌ها';
  }
}

export function getSecurityEventTypeLabel(eventType: SecurityEventItem['eventType']): string {
  switch (eventType) {
    case 'mfa_policy_check':
      return 'بررسی سیاست تأیید دومرحله‌ای';
    case 'step_up_required':
      return 'درخواست احراز هویت مجدد';
    case 'session_revoked':
      return 'لغو نشست کاربری';
    case 'unauthorized_attempt':
      return 'تلاش دسترسی غیرمجاز';
  }
}

export function getDiscrepancyTypeLabel(
  type: ReconciliationFinding['discrepancyType']
): string {
  switch (type) {
    case 'missing_receipt':
      return 'رسید مالی صادرنشده';
    case 'pending_settlement':
      return 'تأیید نهایی تسویه ناتمام';
    case 'amount_mismatch':
      return 'عدم تطابق مبلغ پرداخت';
  }
}

export interface PlatformOverviewSummary {
  totalUsers: number;
  activeUsers: number;
  mfaCoveragePercent: number;
  totalOrganizations: number;
  activeOrganizations: number;
  activeSubscriptions: number;
  openSupportTickets: number;
  unassignedTickets: number;
  openReconciliationCount: number;
  activeIncidentsCount: number;
  healthyServicesCount: number;
  totalServicesCount: number;
}

export function computePlatformOverviewSummary(params: {
  platformUsers: readonly PlatformUserRecord[];
  organizations: readonly Organization[];
  subscriptions: readonly SubscriptionRecord[];
  supportTickets: readonly SupportTicket[];
  reconciliationFindings: readonly ReconciliationFinding[];
  opsIncidents: readonly OpsIncident[];
  opsHealth: readonly OpsHealthService[];
}): PlatformOverviewSummary {
  const {
    platformUsers,
    organizations,
    subscriptions,
    supportTickets,
    reconciliationFindings,
    opsIncidents,
    opsHealth,
  } = params;

  const activeUsers = platformUsers.filter((u) => u.status === 'active').length;
  const mfaEnabledCount = platformUsers.filter((u) => u.mfaEnabled).length;
  const mfaCoveragePercent =
    platformUsers.length > 0 ? Math.round((mfaEnabledCount / platformUsers.length) * 100) : 0;

  return {
    totalUsers: platformUsers.length,
    activeUsers,
    mfaCoveragePercent,
    totalOrganizations: organizations.length,
    activeOrganizations: organizations.filter((o) => o.status === 'active').length,
    activeSubscriptions: subscriptions.filter((s) => s.status === 'active').length,
    openSupportTickets: supportTickets.filter(
      (t) => t.status === 'open' || t.status === 'in_progress' || t.status === 'waiting_customer'
    ).length,
    unassignedTickets: supportTickets.filter(
      (t) => !t.assignedAgentId && t.status !== 'resolved' && t.status !== 'closed'
    ).length,
    openReconciliationCount: reconciliationFindings.filter((r) => r.status !== 'resolved').length,
    activeIncidentsCount: opsIncidents.filter((i) => i.status !== 'resolved').length,
    healthyServicesCount: opsHealth.filter((s) => s.status === 'healthy').length,
    totalServicesCount: opsHealth.length,
  };
}

export function validatePlatformSettings(settings: PlatformSettings): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!settings.platformName.trim() || settings.platformName.trim().length < 2) {
    errors.platformName = 'نام پلتفرم باید حداقل ۲ کاراکتر باشد.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.supportEmail.trim())) {
    errors.supportEmail = 'نشانی ایمیل پشتیبانی معتبر نیست.';
  }
  if (settings.stepUpSessionMinutes < 5 || settings.stepUpSessionMinutes > 120) {
    errors.stepUpSessionMinutes = 'مدت اعتبار احراز هویت مجدد باید بین ۵ تا ۱۲۰ دقیقه باشد.';
  }
  if (settings.sessionIdleTimeoutMinutes < 15 || settings.sessionIdleTimeoutMinutes > 1440) {
    errors.sessionIdleTimeoutMinutes = 'زمان انقضای نشست غیرفعال باید بین ۱۵ تا ۱۴۴۰ دقیقه باشد.';
  }
  if (settings.defaultVatPercent < 0 || settings.defaultVatPercent > 50) {
    errors.defaultVatPercent = 'نرخ مالیات بر ارزش افزوده باید بین ۰ تا ۵۰ درصد باشد.';
  }
  if (!settings.invoicePrefix.trim()) {
    errors.invoicePrefix = 'پیشوند شماره فاکتور الزامی است.';
  }
  if (settings.maintenanceModeEnabled && settings.maintenanceMessage.trim().length < 8) {
    errors.maintenanceMessage = 'در حالت نگهداری، درج متن اطلاع‌رسانی حداقل ۸ کاراکتر الزامی است.';
  }
  return errors;
}

export function getTicketPriorityPresentation(
  priority: SupportTicket['priority']
): StatusPresentation {
  switch (priority) {
    case 'urgent':
      return { label: 'بحرانی', tone: 'danger' };
    case 'high':
      return { label: 'بالا', tone: 'warning' };
    case 'normal':
      return { label: 'عادی', tone: 'info' };
    case 'low':
      return { label: 'کم', tone: 'neutral' };
  }
}

export interface PlanAnalyticsSummary {
  activeSubscriptionsCount: number;
  activeUsersCount: number;
  estimatedMrrToman: number;
  totalPaidSalesToman: number;
  annualDiscountPercent: number;
  quarterlyDiscountPercent: number;
}

export function computePlanAnalytics(params: {
  plan: {
    code: string;
    name: string;
    targetOwner: 'personal' | 'organization';
    prices: ReadonlyArray<{ period: 'monthly' | 'quarterly' | 'annual'; priceToman: number }>;
  };
  subscriptions: readonly SubscriptionRecord[];
  orders: readonly OrderRecord[];
  organizations: readonly Organization[];
  platformUsers: readonly PlatformUserRecord[];
}): PlanAnalyticsSummary {
  const { plan, subscriptions, orders, organizations, platformUsers } = params;

  const matchingSubs = subscriptions.filter(
    (s) => s.planCode === plan.code && (s.status === 'active' || s.status === 'grace_period')
  );

  const monthlyPrice = plan.prices.find((p) => p.period === 'monthly')?.priceToman ?? 0;
  const quarterlyPrice = plan.prices.find((p) => p.period === 'quarterly')?.priceToman ?? 0;
  const annualPrice = plan.prices.find((p) => p.period === 'annual')?.priceToman ?? 0;

  let activeUsersCount = 0;
  if (plan.targetOwner === 'organization') {
    const orgIds = new Set(matchingSubs.map((s) => s.ownerId));
    activeUsersCount = organizations
      .filter((o) => orgIds.has(o.id) || o.subscriptionPlanName === plan.name)
      .reduce((acc, o) => acc + o.memberCount, 0);
  } else {
    activeUsersCount = platformUsers.filter(
      (u) => u.status === 'active' && u.personalPlan === plan.name
    ).length;
  }

  const estimatedMrrToman = matchingSubs.reduce((acc, sub) => {
    if (sub.period === 'annual') {
      return acc + Math.round(annualPrice / 12);
    }
    if (sub.period === 'quarterly') {
      return acc + Math.round(quarterlyPrice / 3);
    }
    return acc + monthlyPrice;
  }, 0);

  const totalPaidSalesToman = orders
    .filter((o) => o.status === 'paid' && o.planName === plan.name)
    .reduce((acc, o) => acc + o.finalAmountToman, 0);

  const annualDiscountPercent =
    monthlyPrice > 0 && annualPrice > 0
      ? Math.max(0, Math.round((1 - annualPrice / (monthlyPrice * 12)) * 100))
      : 0;

  const quarterlyDiscountPercent =
    monthlyPrice > 0 && quarterlyPrice > 0
      ? Math.max(0, Math.round((1 - quarterlyPrice / (monthlyPrice * 3)) * 100))
      : 0;

  return {
    activeSubscriptionsCount: matchingSubs.length,
    activeUsersCount,
    estimatedMrrToman,
    totalPaidSalesToman,
    annualDiscountPercent,
    quarterlyDiscountPercent,
  };
}

