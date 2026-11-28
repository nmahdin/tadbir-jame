import type { EngagementRepositoryState } from '../engagement/types';
import {
  createInitialPlatformIntegrationSeedSlice,
  PLATFORM_CURRENT_SCHEMA_VERSION,
} from './seedData';

/**
 * Non-destructive, strictly idempotent migration from schema v14 (or earlier) to v15.
 * Preserves 100% of existing data across all 22 modules, initializes Procurement 2.0,
 * unified PlatformEntityLinks, PlatformDomainEvents, idempotency ledger, and migration history.
 */
export function migrateRepoToPlatformV15(
  rawRepo: EngagementRepositoryState
): EngagementRepositoryState {
  const defaults = createInitialPlatformIntegrationSeedSlice();
  const prevVersion = rawRepo.schemaVersion ?? 14;
  const effectiveTargetVersion = Math.max(prevVersion, PLATFORM_CURRENT_SCHEMA_VERSION);

  const pickArr = <T,>(existing: T[] | undefined, fallback: T[]): T[] =>
    Array.isArray(existing) ? existing : fallback;

  const existingMigrationHistory = Array.isArray(rawRepo.platformMigrationHistory)
    ? [...rawRepo.platformMigrationHistory]
    : [];

  const alreadyRecordedV15 = existingMigrationHistory.some(
    (m) => m.toVersion === PLATFORM_CURRENT_SCHEMA_VERSION
  );

  const nextMigrationHistory = alreadyRecordedV15
    ? existingMigrationHistory
    : [
        ...existingMigrationHistory,
        {
          id: `pmig-v${prevVersion}-to-v${PLATFORM_CURRENT_SCHEMA_VERSION}`,
          fromVersion: prevVersion,
          toVersion: PLATFORM_CURRENT_SCHEMA_VERSION,
          executedAt: new Date().toISOString(),
          status: 'completed' as const,
          summaryFa: `ارتقای بدون تخریب مخزن از نسخه ${prevVersion} به نسخه ${PLATFORM_CURRENT_SCHEMA_VERSION} (لایه یکپارچه‌سازی سراسری و تدارکات ۲.۰)`,
          preservedCollectionsCount: Object.keys(rawRepo).length,
        },
      ];

  return {
    ...rawRepo,
    schemaVersion: effectiveTargetVersion,
    platformEntityLinks: pickArr(rawRepo.platformEntityLinks, defaults.platformEntityLinks),
    platformDomainEvents: pickArr(rawRepo.platformDomainEvents, defaults.platformDomainEvents),
    platformIdempotencyKeys:
      rawRepo.platformIdempotencyKeys && typeof rawRepo.platformIdempotencyKeys === 'object'
        ? rawRepo.platformIdempotencyKeys
        : defaults.platformIdempotencyKeys,
    platformMigrationHistory: nextMigrationHistory,
    procSuppliers: pickArr(rawRepo.procSuppliers, defaults.procSuppliers),
    procPurchaseRequests: pickArr(rawRepo.procPurchaseRequests, defaults.procPurchaseRequests),
    procRfqs: pickArr(rawRepo.procRfqs, defaults.procRfqs),
    procQuotations: pickArr(rawRepo.procQuotations, defaults.procQuotations),
    procPurchaseOrders: pickArr(rawRepo.procPurchaseOrders, defaults.procPurchaseOrders),
    procGoodsReceipts: pickArr(rawRepo.procGoodsReceipts, defaults.procGoodsReceipts),
    procSupplierInvoices: pickArr(rawRepo.procSupplierInvoices, defaults.procSupplierInvoices),
    procAuditEvents: pickArr(rawRepo.procAuditEvents, defaults.procAuditEvents),
  };
}
