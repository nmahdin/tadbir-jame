import type {
  WorkspaceModuleProfile,
  ModuleCapabilityTier,
} from '../templates/workspaceTemplates';
import type { ActiveModuleShellModel } from './moduleShellRegistry';

const TIER_RANK: Record<ModuleCapabilityTier, number> = {
  simple: 0,
  standard: 1,
  advanced: 2,
};

interface ModuleSimpleCtaOverride {
  label: string;
  to: string;
}

/**
 * Minimum tier required for non-core sub-routes of each workspace module.
 * Routes not listed default to 'simple' (always visible in all tiers).
 */
const MODULE_ROUTE_MIN_TIER: Record<string, Record<string, ModuleCapabilityTier>> = {
  crm: {
    '/crm/service-cases': 'standard',
    '/crm/proposals': 'standard',
    '/crm/reports': 'standard',
    '/crm/marketing': 'advanced',
    '/crm/admin': 'advanced',
  },
  finance: {
    '/finance/receivables': 'standard',
    '/finance/payables': 'standard',
    '/finance/budgets': 'standard',
    '/finance/due-calendar': 'standard',
    '/finance/accounting': 'advanced',
    '/finance/journals/new': 'advanced',
    '/finance/payroll': 'advanced',
    '/finance/admin': 'advanced',
  },
  projects: {
    '/projects/planning': 'standard',
    '/projects/resources': 'standard',
    '/projects/reports': 'standard',
    '/projects/financials': 'advanced',
    '/projects/risks': 'advanced',
    '/projects/admin': 'advanced',
  },
  hrm: {
    '/hrm/organization': 'standard',
    '/hrm/contracts': 'standard',
    '/hrm/self-service': 'standard',
    '/hrm/reports': 'standard',
    '/hrm/recruitment': 'advanced',
    '/hrm/lifecycle': 'advanced',
    '/hrm/performance': 'advanced',
    '/hrm/training': 'advanced',
    '/hrm/admin': 'advanced',
  },
  calendar: {
    '/calendar/team': 'standard',
    '/calendar/resources': 'standard',
    '/calendar/reports': 'advanced',
    '/calendar/admin': 'advanced',
  },
  meetings: {
    '/meetings/reports': 'standard',
    '/meetings/admin': 'advanced',
  },
  goals: {
    '/goals/okrs': 'standard',
    '/goals/reports': 'standard',
    '/goals/admin': 'advanced',
  },
  habits: {
    '/habits/programs': 'standard',
    '/habits/reports': 'standard',
    '/habits/admin': 'advanced',
  },
  notes: {
    '/notes/templates': 'standard',
    '/notes/discovery': 'advanced',
    '/notes/reports': 'advanced',
  },
  dam: {
    '/dam/usage': 'standard',
    '/dam/governance': 'advanced',
    '/dam/reports': 'advanced',
  },
  content: {
    '/content/workflow': 'standard',
    '/content/publications': 'standard',
    '/content/reports': 'advanced',
  },
  sales: {
    '/sales/proformas': 'standard',
    '/sales/returns': 'standard',
    '/sales/wholesale': 'advanced',
    '/sales/b2b-pipeline': 'advanced',
    '/sales/b2b-portal': 'advanced',
    '/sales/restock-reminders': 'advanced',
    '/sales/consignment': 'advanced',
  },
  catalog: {
    '/products/bundles': 'standard',
    '/pricing': 'standard',
    '/products/catalogs': 'advanced',
    '/products/quality-audit': 'advanced',
  },
  inventory: {
    '/inventory/reorder': 'standard',
    '/inventory/transfers': 'advanced',
    '/inventory/quality': 'advanced',
  },
  'store-ops': {
    '/operations/productivity': 'standard',
    '/operations/anomalies': 'advanced',
    '/operations/automation': 'advanced',
  },
  chat: {
    '/chat/search': 'standard',
    '/chat/admin': 'advanced',
  },
  'operational-records': {
    '/operational-records/intake': 'standard',
    '/operational-records/reports': 'advanced',
  },
};

const SIMPLE_CTA_OVERRIDES: Record<string, ModuleSimpleCtaOverride> = {
  finance: {
    label: 'ثبت درآمد یا هزینه',
    to: '/finance/income-expenses',
  },
};

export function isRouteAllowedForTier(
  moduleKey: string,
  routePath: string,
  tier: ModuleCapabilityTier
): boolean {
  const rules = MODULE_ROUTE_MIN_TIER[moduleKey];
  if (!rules) return true;
  const required = rules[routePath] ?? 'simple';
  return TIER_RANK[tier] >= TIER_RANK[required];
}

export interface TierFilteredModuleShell extends ActiveModuleShellModel {
  activeTier: ModuleCapabilityTier;
  hiddenRoutesCount: number;
}

/**
 * Purely filters a resolved module local sidebar model according to the workspace's
 * configured capability profile (simple / standard / advanced).
 *
 * Guarantees:
 * - Always keeps the currently active route visible so the user never gets stranded.
 * - Drops any group that becomes empty so no empty accordions appear.
 * - Adjusts primaryCta when the default CTA targets a route hidden in simple mode.
 */
export function filterModuleShellByProfile(
  shell: ActiveModuleShellModel,
  profile?: WorkspaceModuleProfile | null
): TierFilteredModuleShell {
  const tier: ModuleCapabilityTier = profile?.tier ?? 'standard';
  if (tier === 'advanced') {
    return {
      ...shell,
      activeTier: tier,
      hiddenRoutesCount: 0,
    };
  }

  let hiddenCount = 0;

  const filteredGroups = shell.groups
    .map((group) => {
      const visibleItems = group.items.filter((item) => {
        if (item.to === shell.activeItemPath) return true;
        const allowed = isRouteAllowedForTier(shell.moduleKey, item.to, tier);
        if (!allowed) hiddenCount += 1;
        return allowed;
      });
      return {
        ...group,
        items: visibleItems,
      };
    })
    .filter((group) => group.items.length > 0);

  // Safety fallback: never return an empty sidebar
  const safeGroups = filteredGroups.length > 0 ? filteredGroups : shell.groups;

  let nextCta = shell.primaryCta;
  if (!isRouteAllowedForTier(shell.moduleKey, shell.primaryCta.to, tier)) {
    const override = SIMPLE_CTA_OVERRIDES[shell.moduleKey];
    if (override) {
      nextCta = {
        ...shell.primaryCta,
        label: override.label,
        to: override.to,
      };
    } else if (safeGroups[0]?.items[0]) {
      nextCta = {
        ...shell.primaryCta,
        label: safeGroups[0].items[0].label,
        to: safeGroups[0].items[0].to,
      };
    }
  }

  return {
    ...shell,
    primaryCta: nextCta,
    groups: safeGroups,
    activeTier: tier,
    hiddenRoutesCount: hiddenCount,
  };
}
