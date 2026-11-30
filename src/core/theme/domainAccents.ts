import {
  getModuleShellDescriptor,
  type ModuleCapabilityCategoryId,
} from '../navigation/moduleShellRegistry';

export interface DomainAccentTheme {
  id: ModuleCapabilityCategoryId | 'platform' | 'organization';
  /** Crisp icon & label foreground on soft tint */
  textClass: string;
  /** Soft tinted icon well background */
  softBgClass: string;
  /** Subtle hover tint on icon well */
  hoverSoftBgClass: string;
  /** Filled active capsule gradient (used on active rail / local sidebar items) */
  activeGradientClass: string;
  /** Subtle tight matching shadow for active capsule */
  activeShadowClass: string;
  /** Soft border / ring tint for active cards */
  activeRingClass: string;
}

export const DOMAIN_ACCENTS: Record<
  ModuleCapabilityCategoryId | 'platform' | 'organization',
  DomainAccentTheme
> = {
  commerce: {
    id: 'commerce',
    textClass: 'text-blue-600 dark:text-blue-400',
    softBgClass: 'bg-blue-50 dark:bg-blue-500/15',
    hoverSoftBgClass: 'group-hover:bg-blue-600 group-hover:text-white',
    activeGradientClass: 'bg-gradient-to-l from-[#2563EB] to-[#3B82F6]',
    activeShadowClass: 'shadow-[0_2px_7px_-2px_rgba(37,99,235,0.32)]',
    activeRingClass: 'ring-blue-500/35',
  },
  operations_finance: {
    id: 'operations_finance',
    textClass: 'text-teal-600 dark:text-teal-400',
    softBgClass: 'bg-teal-50 dark:bg-teal-500/15',
    hoverSoftBgClass: 'group-hover:bg-teal-600 group-hover:text-white',
    activeGradientClass: 'bg-gradient-to-l from-[#0D9488] to-[#14B8A6]',
    activeShadowClass: 'shadow-[0_2px_7px_-2px_rgba(13,148,136,0.32)]',
    activeRingClass: 'ring-teal-500/35',
  },
  customers_growth: {
    id: 'customers_growth',
    textClass: 'text-violet-600 dark:text-violet-400',
    softBgClass: 'bg-violet-50 dark:bg-violet-500/15',
    hoverSoftBgClass: 'group-hover:bg-violet-600 group-hover:text-white',
    activeGradientClass: 'bg-gradient-to-l from-[#7C3AED] to-[#8B5CF6]',
    activeShadowClass: 'shadow-[0_2px_7px_-2px_rgba(124,58,237,0.32)]',
    activeRingClass: 'ring-violet-500/35',
  },
  planning: {
    id: 'planning',
    textClass: 'text-amber-600 dark:text-amber-400',
    softBgClass: 'bg-amber-50 dark:bg-amber-500/15',
    hoverSoftBgClass: 'group-hover:bg-amber-500 group-hover:text-white',
    activeGradientClass: 'bg-gradient-to-l from-[#D97706] to-[#F59E0B]',
    activeShadowClass: 'shadow-[0_2px_7px_-2px_rgba(217,119,6,0.32)]',
    activeRingClass: 'ring-amber-500/35',
  },
  knowledge_content: {
    id: 'knowledge_content',
    textClass: 'text-rose-600 dark:text-rose-400',
    softBgClass: 'bg-rose-50 dark:bg-rose-500/15',
    hoverSoftBgClass: 'group-hover:bg-rose-600 group-hover:text-white',
    activeGradientClass: 'bg-gradient-to-l from-[#E11D48] to-[#F43F5E]',
    activeShadowClass: 'shadow-[0_2px_7px_-2px_rgba(225,29,72,0.32)]',
    activeRingClass: 'ring-rose-500/35',
  },
  platform: {
    id: 'platform',
    textClass: 'text-indigo-600 dark:text-indigo-400',
    softBgClass: 'bg-indigo-50 dark:bg-indigo-500/15',
    hoverSoftBgClass: 'group-hover:bg-indigo-600 group-hover:text-white',
    activeGradientClass: 'bg-gradient-to-l from-[#4F46E5] to-[#7C3AED]',
    activeShadowClass: 'shadow-[0_2px_7px_-2px_rgba(79,70,229,0.32)]',
    activeRingClass: 'ring-indigo-500/35',
  },
  organization: {
    id: 'organization',
    textClass: 'text-sky-600 dark:text-sky-400',
    softBgClass: 'bg-sky-50 dark:bg-sky-500/15',
    hoverSoftBgClass: 'group-hover:bg-sky-600 group-hover:text-white',
    activeGradientClass: 'bg-gradient-to-l from-[#0284C7] to-[#2563EB]',
    activeShadowClass: 'shadow-[0_2px_7px_-2px_rgba(2,132,199,0.3)]',
    activeRingClass: 'ring-sky-500/35',
  },
};

export function getDomainAccentByCategory(
  categoryId: ModuleCapabilityCategoryId
): DomainAccentTheme {
  return DOMAIN_ACCENTS[categoryId] ?? DOMAIN_ACCENTS.commerce;
}

export function getDomainAccentForModule(moduleKey: string): DomainAccentTheme {
  const descriptor = getModuleShellDescriptor(moduleKey);
  if (!descriptor) return DOMAIN_ACCENTS.commerce;
  return getDomainAccentByCategory(descriptor.capabilityCategory);
}
