import { useCallback, useMemo } from 'react';
import type { AuthUser } from '../../../core/types';
import type { ToastItem } from '../../../core/context/TadbirContext';
import type { MutationOutcome } from '../../engagement/EngagementContext';
import type { EngagementRepositoryState } from '../../engagement/types';
import type { CRMEntityType } from '../types';
import type { useCrm } from '../useCrm';
import {
  buildRenewedContract,
  computeCaseSatisfactionMetrics,
  computeContractEffectiveStatus,
  computeOrderItemTotalToman,
  computeOrderTotalsToman,
  evaluateAutomationRulesForEvent,
  filterBulkDispatchRecipients,
  renderTemplateText,
  runSlaBreachEscalationBatch,
} from './extendedEngine';
import type {
  CRMApiScope,
  CRMAttachmentEntityType,
  CRMAutomationActionType,
  CRMAutomationTriggerEvent,
  CRMBulkDispatchChannel,
  CRMContractStatus,
  CRMCustomReportSource,
  CRMCustomerContract,
  CRMCustomerJourneyStep,
  CRMFormLayoutFieldConfig,
  CRMKnowledgeArticle,
  CRMMessengerChannel,
  CRMProductBillingCycle,
  CRMSalesOrderItem,
  CRMSalesOrderStatus,
  CRMSalesProposal,
  CRMServiceCase,
  CRMServiceCasePriority,
  CRMServiceCaseType,
  CRMTemplateCategory,
  CRMContactProfileExtension,
  CRMPermissionKey,
} from './types';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function nowStamp(): string {
  const d = new Date();
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export interface UseCrmExtendedDeps {
  crm: ReturnType<typeof useCrm>;
  repo: EngagementRepositoryState;
  updateRepo: (updater: (prev: EngagementRepositoryState) => EngagementRepositoryState) => void;
  activeWorkspaceId: string;
  user: AuthUser;
  today: string;
  actorName: string;
  hasPermission: (perm: CRMPermissionKey) => boolean;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  contactProfiles: CRMContactProfileExtension[];
  proposals: CRMSalesProposal[];
  serviceCases: CRMServiceCase[];
}

export function useCrmExtended(deps: UseCrmExtendedDeps) {
  const {
    crm,
    repo,
    updateRepo,
    activeWorkspaceId,
    user,
    today,
    actorName,
    hasPermission,
    pushToast,
    contactProfiles,
    proposals,
    serviceCases,
  } = deps;

  /* ==================== Workspace-Scoped Collections ==================== */
  const products = useMemo(
    () => (repo.crmProducts ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmProducts, activeWorkspaceId]
  );
  const pricebooks = useMemo(
    () => (repo.crmPricebooks ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmPricebooks, activeWorkspaceId]
  );
  const salesOrders = useMemo(
    () => (repo.crmSalesOrders ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmSalesOrders, activeWorkspaceId]
  );
  const contracts = useMemo(
    () =>
      (repo.crmCustomerContracts ?? [])
        .filter((x) => x.workspaceId === activeWorkspaceId)
        .map((c) => ({
          ...c,
          status: computeContractEffectiveStatus(c, today),
        })),
    [repo.crmCustomerContracts, activeWorkspaceId, today]
  );
  const landingPages = useMemo(
    () => (repo.crmLandingPages ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmLandingPages, activeWorkspaceId]
  );
  const bulkDispatches = useMemo(
    () => (repo.crmBulkDispatches ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmBulkDispatches, activeWorkspaceId]
  );
  const customerJourneys = useMemo(
    () => (repo.crmCustomerJourneys ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmCustomerJourneys, activeWorkspaceId]
  );
  const slaPolicies = useMemo(
    () => (repo.crmSlaPolicies ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmSlaPolicies, activeWorkspaceId]
  );
  const knowledgeArticles = useMemo(
    () => (repo.crmKnowledgeArticles ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmKnowledgeArticles, activeWorkspaceId]
  );
  const caseFeedbacks = useMemo(
    () => (repo.crmCaseFeedbacks ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmCaseFeedbacks, activeWorkspaceId]
  );
  const attachments = useMemo(
    () => (repo.crmAttachments ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmAttachments, activeWorkspaceId]
  );
  const messengerThreads = useMemo(
    () => (repo.crmMessengerThreads ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmMessengerThreads, activeWorkspaceId]
  );
  const automationRules = useMemo(
    () => (repo.crmAutomationRules ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmAutomationRules, activeWorkspaceId]
  );
  const automationLogs = useMemo(
    () => (repo.crmAutomationLogs ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmAutomationLogs, activeWorkspaceId]
  );
  const reminders = useMemo(
    () => (repo.crmReminders ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmReminders, activeWorkspaceId]
  );
  const systemNotifications = useMemo(
    () => (repo.crmSystemNotifications ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmSystemNotifications, activeWorkspaceId]
  );
  const webhookEndpoints = useMemo(
    () => (repo.crmWebhookEndpoints ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmWebhookEndpoints, activeWorkspaceId]
  );
  const messageQueue = useMemo(
    () => (repo.crmMessageQueue ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmMessageQueue, activeWorkspaceId]
  );
  const apiKeys = useMemo(
    () => (repo.crmApiKeys ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmApiKeys, activeWorkspaceId]
  );
  const customReports = useMemo(
    () => (repo.crmCustomReports ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmCustomReports, activeWorkspaceId]
  );
  const sharedReportLinks = useMemo(
    () => (repo.crmSharedReportLinks ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmSharedReportLinks, activeWorkspaceId]
  );
  const formLayouts = useMemo(
    () => (repo.crmFormLayouts ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmFormLayouts, activeWorkspaceId]
  );
  const messageTemplates = useMemo(
    () => (repo.crmMessageTemplates ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmMessageTemplates, activeWorkspaceId]
  );

  const caseSatisfactionSummary = useMemo(
    () => computeCaseSatisfactionMetrics(caseFeedbacks),
    [caseFeedbacks]
  );
  const unreadNotificationsCount = useMemo(
    () => systemNotifications.filter((n) => !n.read).length,
    [systemNotifications]
  );
  const pendingRemindersCount = useMemo(
    () => reminders.filter((r) => r.status === 'pending').length,
    [reminders]
  );

  /* ==================== Automation Execution Helper ==================== */
  const triggerAutomationEvent = useCallback(
    (params: {
      triggerEvent: CRMAutomationTriggerEvent;
      entityRef: string;
      entityLabel: string;
      context?: { priority?: string; expectedValueToman?: number | null; sourceType?: string };
    }): { executedCount: number } => {
      const evaluations = evaluateAutomationRulesForEvent({
        workspaceId: activeWorkspaceId,
        triggerEvent: params.triggerEvent,
        rules: repo.crmAutomationRules ?? [],
        context: params.context ?? {},
      });
      if (evaluations.length === 0) return { executedCount: 0 };

      const stamp = nowStamp();
      const matched = evaluations.filter((e) => e.matched);

      updateRepo((prev) => {
        const nextLogs = [...(prev.crmAutomationLogs ?? [])];
        const nextNotifications = [...(prev.crmSystemNotifications ?? [])];
        const nextReminders = [...(prev.crmReminders ?? [])];
        const nextQueue = [...(prev.crmMessageQueue ?? [])];
        const nextActivities = [...prev.crmActivities];
        const executedIds = new Set<string>();

        for (const ev of evaluations) {
          if (!ev.matched) {
            nextLogs.unshift({
              id: makeId('crm-alog'),
              workspaceId: activeWorkspaceId,
              ruleId: ev.rule.id,
              ruleName: ev.rule.name,
              triggerEvent: params.triggerEvent,
              entityRef: params.entityRef,
              outcome: 'skipped_condition',
              detail: ev.reason,
              executedAt: stamp,
            });
            continue;
          }

          executedIds.add(ev.rule.id);
          nextLogs.unshift({
            id: makeId('crm-alog'),
            workspaceId: activeWorkspaceId,
            ruleId: ev.rule.id,
            ruleName: ev.rule.name,
            triggerEvent: params.triggerEvent,
            entityRef: params.entityRef,
            outcome: 'executed',
            detail: `اجرای خودکار اقدام «${ev.rule.actionSummary}» روی ${params.entityLabel}`,
            executedAt: stamp,
          });

          if (ev.actionType === 'create_follow_up_activity') {
            nextActivities.unshift({
              id: makeId('crm-act-auto'),
              workspaceId: activeWorkspaceId,
              activityType: 'follow_up',
              title: `پیگیری خودکار: ${params.entityLabel}`,
              description: `ایجادشده توسط قانون اتوماسیون «${ev.rule.name}»`,
              contactId: null,
              companyId: null,
              leadId: null,
              opportunityId: null,
              assignedUserId: user.id,
              assignedUserName: actorName,
              status: 'planned',
              scheduledAt: today,
              completedAt: null,
              outcome: null,
              createdAt: today,
              updatedAt: today,
            });
          } else if (ev.actionType === 'create_reminder') {
            nextReminders.unshift({
              id: makeId('crm-rem-auto'),
              workspaceId: activeWorkspaceId,
              title: `یادآور خودکار: ${params.entityLabel}`,
              entityType: 'activity',
              entityId: params.entityRef,
              dueAt: `${today} 16:00`,
              channel: 'in_app',
              assignedUserId: user.id,
              assignedUserName: actorName,
              status: 'pending',
              createdAt: today,
            });
          } else if (ev.actionType === 'queue_template_message') {
            const tpl = (prev.crmMessageTemplates ?? []).find((t) => t.id === ev.rule.templateId);
            nextQueue.unshift({
              id: makeId('crm-mq-auto'),
              workspaceId: activeWorkspaceId,
              channel: tpl?.category === 'sms' ? 'sms' : 'email',
              recipient: params.entityLabel,
              subjectOrEvent: tpl?.subject ?? ev.rule.name,
              payloadPreview: tpl ? renderTemplateText(tpl.body, { contactName: params.entityLabel, ownerName: actorName }) : ev.rule.actionSummary,
              status: 'queued',
              attempts: 0,
              lastError: null,
              createdAt: stamp,
              updatedAt: stamp,
            });
          } else if (ev.actionType === 'fire_webhook') {
            const hooks = (prev.crmWebhookEndpoints ?? []).filter(
              (w) => w.workspaceId === activeWorkspaceId && w.active && w.subscribedEvents.includes(params.triggerEvent)
            );
            for (const wh of hooks) {
              nextQueue.unshift({
                id: makeId('crm-mq-wh'),
                workspaceId: activeWorkspaceId,
                channel: 'webhook',
                recipient: wh.targetUrl,
                subjectOrEvent: params.triggerEvent,
                payloadPreview: JSON.stringify({ event: params.triggerEvent, entityRef: params.entityRef, timestamp: stamp }),
                status: 'queued',
                attempts: 0,
                lastError: null,
                createdAt: stamp,
                updatedAt: stamp,
              });
            }
          }

          nextNotifications.unshift({
            id: makeId('crm-ntf-auto'),
            workspaceId: activeWorkspaceId,
            severity: params.triggerEvent === 'service_case_sla_breached' ? 'danger' : 'info',
            category: 'automation',
            title: `اجرای اتوماسیون: ${ev.rule.name}`,
            message: `${params.entityLabel} — ${ev.rule.actionSummary}`,
            relatedPath: '/crm/admin',
            read: false,
            createdAt: stamp,
          });
        }

        return {
          ...prev,
          crmActivities: nextActivities,
          crmReminders: nextReminders,
          crmMessageQueue: nextQueue,
          crmSystemNotifications: nextNotifications,
          crmAutomationLogs: nextLogs,
          crmAutomationRules: (prev.crmAutomationRules ?? []).map((r) =>
            executedIds.has(r.id)
              ? { ...r, executionCount: r.executionCount + 1, lastExecutedAt: stamp }
              : r
          ),
        };
      });

      return { executedCount: matched.length };
    },
    [activeWorkspaceId, repo.crmAutomationRules, updateRepo, user.id, actorName, today]
  );

  /* ==================== 1. Products & Pricebooks ==================== */
  const createProduct = useCallback(
    (params: {
      sku: string;
      name: string;
      category: string;
      unit: string;
      basePriceToman: number;
      defaultTaxPercent: number;
      billingCycle: CRMProductBillingCycle;
      description: string;
    }): MutationOutcome => {
      if (!hasPermission('manage_opportunities') && !hasPermission('manage_crm_settings')) {
        return { ok: false, message: 'مجوز افزودن محصول را ندارید.' };
      }
      if (!params.name.trim()) return { ok: false, message: 'نام محصول یا خدمت الزامی است.' };
      const id = makeId('crm-prd');
      updateRepo((prev) => ({
        ...prev,
        crmProducts: [
          {
            id,
            workspaceId: activeWorkspaceId,
            sku: params.sku.trim().toUpperCase() || `SKU-${Date.now().toString().slice(-4)}`,
            name: params.name.trim(),
            category: params.category.trim() || 'عمومی',
            unit: params.unit.trim() || 'عدد',
            basePriceToman: Math.max(0, Math.round(params.basePriceToman)),
            defaultTaxPercent: Math.max(0, Math.min(50, Math.round(params.defaultTaxPercent))),
            billingCycle: params.billingCycle,
            active: true,
            description: params.description.trim(),
            createdAt: today,
          },
          ...(prev.crmProducts ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'محصول/خدمت به کاتالوگ CRM افزوده شد' });
      return { ok: true, message: 'محصول ایجاد شد.', id };
    },
    [hasPermission, activeWorkspaceId, today, updateRepo, pushToast]
  );

  const toggleProductActive = useCallback(
    (productId: string): MutationOutcome => {
      updateRepo((prev) => ({
        ...prev,
        crmProducts: (prev.crmProducts ?? []).map((p) =>
          p.id === productId ? { ...p, active: !p.active } : p
        ),
      }));
      return { ok: true, message: 'وضعیت محصول تغییر کرد.' };
    },
    [updateRepo]
  );

  const createPricebook = useCallback(
    (params: { name: string; tierLabel: string; defaultDiscountPercent: number; validUntil: string | null }): MutationOutcome => {
      if (!params.name.trim()) return { ok: false, message: 'نام دفترچه قیمت الزامی است.' };
      const id = makeId('crm-pb');
      updateRepo((prev) => ({
        ...prev,
        crmPricebooks: [
          {
            id,
            workspaceId: activeWorkspaceId,
            name: params.name.trim(),
            tierLabel: params.tierLabel.trim() || 'ویژه',
            defaultDiscountPercent: Math.max(0, Math.min(80, Math.round(params.defaultDiscountPercent))),
            active: true,
            validUntil: params.validUntil,
            productOverrides: [],
            createdAt: today,
          },
          ...(prev.crmPricebooks ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'تعرفه / دفترچه قیمت جدید ثبت شد' });
      return { ok: true, message: 'تعرفه ثبت شد.', id };
    },
    [activeWorkspaceId, today, updateRepo, pushToast]
  );

  /* ==================== 2. Sales Orders & Customer Contracts ==================== */
  const createSalesOrderFromProposal = useCallback(
    (proposalId: string): MutationOutcome => {
      if (!hasPermission('manage_opportunities')) {
        return { ok: false, message: 'مجوز صدور سفارش فروش را ندارید.' };
      }
      const prop = proposals.find((p) => p.id === proposalId);
      if (!prop) return { ok: false, message: 'پیشنهاد فروش یافت نشد.' };

      const id = makeId('crm-ord');
      const items: CRMSalesOrderItem[] = prop.items.map((it, idx) => ({
        id: `${id}-it-${idx + 1}`,
        productId: null,
        description: it.description,
        quantity: it.quantity,
        unit: it.unit,
        unitPriceToman: it.unitPriceToman,
        discountToman: it.discountToman,
        taxToman: it.taxToman,
        lineTotalToman: it.lineTotalToman,
      }));
      const opp = crm.wsOpportunities.find((o) => o.id === prop.opportunityId);
      const orderNumber = `ORD-1404-${String(salesOrders.length + 102).padStart(3, '0')}`;

      updateRepo((prev) => ({
        ...prev,
        crmSalesOrders: [
          {
            id,
            workspaceId: activeWorkspaceId,
            orderNumber,
            proposalId: prop.id,
            opportunityId: prop.opportunityId,
            contactId: opp?.contactId ?? null,
            companyId: opp?.companyId ?? null,
            customerPartyReference: prop.customerPartyReference,
            status: 'confirmed',
            orderDate: today,
            expectedDeliveryDate: null,
            subtotalToman: prop.subtotalToman,
            discountToman: prop.discountToman,
            taxToman: prop.taxToman,
            totalToman: prop.totalToman,
            items,
            financeInvoiceRequestId: prop.financeInvoiceRequestId,
            notes: `ایجادشده از روی پیشنهاد فروش ${prop.proposalNumber} (نسخه ${prop.revisionNumber})`,
            createdByUserId: user.id,
            createdByName: actorName,
            createdAt: today,
            updatedAt: today,
          },
          ...(prev.crmSalesOrders ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: `سفارش فروش ${orderNumber} ثبت شد` });
      return { ok: true, message: 'سفارش فروش ایجاد شد.', id };
    },
    [hasPermission, proposals, crm.wsOpportunities, salesOrders.length, activeWorkspaceId, today, user.id, actorName, updateRepo, pushToast]
  );

  const createDirectSalesOrder = useCallback(
    (params: {
      customerPartyReference: string;
      opportunityId: string | null;
      productId: string | null;
      description: string;
      quantity: number;
      unit: string;
      unitPriceToman: number;
      discountToman: number;
      taxToman: number;
      expectedDeliveryDate: string | null;
      notes: string;
    }): MutationOutcome => {
      if (!hasPermission('manage_opportunities')) return { ok: false, message: 'مجوز ثبت سفارش را ندارید.' };
      if (!params.customerPartyReference.trim() || !params.description.trim()) {
        return { ok: false, message: 'نام مشتری و شرح ردیف سفارش الزامی است.' };
      }
      const id = makeId('crm-ord');
      const item: CRMSalesOrderItem = {
        id: `${id}-it-1`,
        productId: params.productId,
        description: params.description.trim(),
        quantity: Math.max(1, Math.round(params.quantity)),
        unit: params.unit.trim() || 'عدد',
        unitPriceToman: Math.max(0, Math.round(params.unitPriceToman)),
        discountToman: Math.max(0, Math.round(params.discountToman)),
        taxToman: Math.max(0, Math.round(params.taxToman)),
        lineTotalToman: computeOrderItemTotalToman(params),
      };
      const totals = computeOrderTotalsToman([item]);
      const orderNumber = `ORD-1404-${String(salesOrders.length + 102).padStart(3, '0')}`;

      updateRepo((prev) => ({
        ...prev,
        crmSalesOrders: [
          {
            id,
            workspaceId: activeWorkspaceId,
            orderNumber,
            proposalId: null,
            opportunityId: params.opportunityId,
            contactId: null,
            companyId: null,
            customerPartyReference: params.customerPartyReference.trim(),
            status: 'draft',
            orderDate: today,
            expectedDeliveryDate: params.expectedDeliveryDate || null,
            ...totals,
            items: [item],
            financeInvoiceRequestId: null,
            notes: params.notes.trim(),
            createdByUserId: user.id,
            createdByName: actorName,
            createdAt: today,
            updatedAt: today,
          },
          ...(prev.crmSalesOrders ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: `سفارش فروش ${orderNumber} ثبت شد` });
      return { ok: true, message: 'سفارش ایجاد شد.', id };
    },
    [hasPermission, salesOrders.length, activeWorkspaceId, today, user.id, actorName, updateRepo, pushToast]
  );

  const transitionSalesOrderStatus = useCallback(
    (orderId: string, nextStatus: CRMSalesOrderStatus): MutationOutcome => {
      updateRepo((prev) => ({
        ...prev,
        crmSalesOrders: (prev.crmSalesOrders ?? []).map((o) =>
          o.id === orderId ? { ...o, status: nextStatus, updatedAt: today } : o
        ),
      }));
      pushToast({ tone: 'success', title: 'وضعیت سفارش فروش به‌روزرسانی شد' });
      return { ok: true, message: 'وضعیت سفارش تغییر کرد.' };
    },
    [today, updateRepo, pushToast]
  );

  const createCustomerContract = useCallback(
    (params: {
      title: string;
      companyId: string | null;
      contactId: string | null;
      opportunityId: string | null;
      proposalId: string | null;
      orderId: string | null;
      startDate: string;
      endDate: string;
      contractValueToman: number;
      termsSummary: string;
      autoRemindDaysBefore?: number;
    }): MutationOutcome => {
      if (!hasPermission('manage_opportunities')) return { ok: false, message: 'مجوز ایجاد قرارداد را ندارید.' };
      if (!params.title.trim()) return { ok: false, message: 'عنوان قرارداد الزامی است.' };
      const id = makeId('crm-ctr');
      const contractNumber = `CTR-1404-${String(contracts.length + 20).padStart(3, '0')}`;
      updateRepo((prev) => ({
        ...prev,
        crmCustomerContracts: [
          {
            id,
            workspaceId: activeWorkspaceId,
            contractNumber,
            title: params.title.trim(),
            companyId: params.companyId,
            contactId: params.contactId,
            opportunityId: params.opportunityId,
            proposalId: params.proposalId,
            orderId: params.orderId,
            status: 'pending_signature',
            startDate: params.startDate || today,
            endDate: params.endDate || today,
            autoRemindDaysBefore: params.autoRemindDaysBefore ?? 20,
            contractValueToman: Math.max(0, Math.round(params.contractValueToman)),
            renewalCount: 0,
            parentContractId: null,
            signedByCustomerName: null,
            signedAt: null,
            termsSummary: params.termsSummary.trim(),
            terminationReason: null,
            ownerUserId: user.id,
            ownerName: actorName,
            createdAt: today,
            updatedAt: today,
          },
          ...(prev.crmCustomerContracts ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: `قرارداد ${contractNumber} ایجاد شد` });
      return { ok: true, message: 'قرارداد ثبت شد.', id };
    },
    [hasPermission, contracts.length, activeWorkspaceId, today, user.id, actorName, updateRepo, pushToast]
  );

  const activateCustomerContract = useCallback(
    (contractId: string, signedByName: string): MutationOutcome => {
      updateRepo((prev) => ({
        ...prev,
        crmCustomerContracts: (prev.crmCustomerContracts ?? []).map((c) =>
          c.id === contractId
            ? {
                ...c,
                status: 'active' as CRMContractStatus,
                signedByCustomerName: signedByName.trim() || 'نماینده مجاز مشتری',
                signedAt: today,
                updatedAt: today,
              }
            : c
        ),
      }));
      pushToast({ tone: 'success', title: 'قرارداد امضا و فعال شد' });
      return { ok: true, message: 'قرارداد فعال شد.' };
    },
    [today, updateRepo, pushToast]
  );

  const renewCustomerContract = useCallback(
    (contractId: string, newEndDate: string, newValueToman?: number): MutationOutcome => {
      const src = (repo.crmCustomerContracts ?? []).find((c) => c.id === contractId);
      if (!src) return { ok: false, message: 'قرارداد یافت نشد.' };
      const newId = makeId('crm-ctr');
      const { updatedSource, renewedContract } = buildRenewedContract({
        sourceContract: src,
        newId,
        newContractNumber: `${src.contractNumber}-R${src.renewalCount + 1}`,
        newStartDate: today,
        newEndDate: newEndDate || '2027-12-30',
        newValueToman,
        nowIso: today,
      });
      updateRepo((prev) => ({
        ...prev,
        crmCustomerContracts: [
          renewedContract,
          ...(prev.crmCustomerContracts ?? []).map((c) => (c.id === contractId ? updatedSource : c)),
        ],
      }));
      pushToast({ tone: 'success', title: `قرارداد تمدیدشده ${renewedContract.contractNumber} فعال شد` });
      return { ok: true, message: 'قرارداد تمدید شد.', id: newId };
    },
    [repo.crmCustomerContracts, today, updateRepo, pushToast]
  );

  const terminateCustomerContract = useCallback(
    (contractId: string, reason: string): MutationOutcome => {
      updateRepo((prev) => ({
        ...prev,
        crmCustomerContracts: (prev.crmCustomerContracts ?? []).map((c) =>
          c.id === contractId
            ? {
                ...c,
                status: 'terminated' as const,
                terminationReason: reason.trim() || 'خاتمه توافقی',
                updatedAt: today,
              }
            : c
        ),
      }));
      pushToast({ tone: 'warning', title: 'قرارداد خاتمه یافت' });
      return { ok: true, message: 'قرارداد خاتمه یافت.' };
    },
    [today, updateRepo, pushToast]
  );

  /* ==================== 3. Marketing: Landing Pages, Bulk Dispatch, Journeys ==================== */
  const createLandingPage = useCallback(
    (params: {
      title: string;
      slug: string;
      headline: string;
      subheadline: string;
      ctaLabel: string;
      linkedCampaignId: string | null;
    }): MutationOutcome => {
      if (!params.title.trim() || !params.headline.trim()) {
        return { ok: false, message: 'عنوان و تیتر لندینگ الزامی است.' };
      }
      const id = makeId('crm-lp');
      updateRepo((prev) => ({
        ...prev,
        crmLandingPages: [
          {
            id,
            workspaceId: activeWorkspaceId,
            slug: params.slug.trim().toLowerCase().replace(/\s+/g, '-') || `lp-${Date.now().toString(36)}`,
            title: params.title.trim(),
            headline: params.headline.trim(),
            subheadline: params.subheadline.trim() || 'اطلاعات خود را برای تماس کارشناسان ثبت کنید.',
            ctaLabel: params.ctaLabel.trim() || 'ثبت درخواست مشاوره',
            linkedCampaignId: params.linkedCampaignId || null,
            linkedFormId: null,
            defaultLeadSourceId: null,
            status: 'published',
            viewsCount: 1,
            conversionsCount: 0,
            collectCompany: true,
            collectPhone: true,
            createdAt: today,
            updatedAt: today,
          },
          ...(prev.crmLandingPages ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'صفحه فرود (Landing Page) منتشر شد' });
      return { ok: true, message: 'لندینگ ایجاد شد.', id };
    },
    [activeWorkspaceId, today, updateRepo, pushToast]
  );

  const submitLandingPageLead = useCallback(
    (params: {
      landingPageId: string;
      fullName: string;
      email: string;
      phone: string;
      companyName: string;
      notes: string;
    }): MutationOutcome => {
      const lp = landingPages.find((l) => l.id === params.landingPageId);
      if (!lp) return { ok: false, message: 'صفحه فرود یافت نشد.' };
      if (!params.fullName.trim()) return { ok: false, message: 'نام متقاضی الزامی است.' };

      const parts = params.fullName.trim().split(/\s+/);
      const firstName = parts[0] ?? params.fullName.trim();
      const lastName = parts.slice(1).join(' ') || 'بازدیدکننده لندینگ';

      const ctRes = crm.createContact({
        firstName,
        lastName,
        email: params.email.trim(),
        phone: params.phone.trim(),
        jobTitle: params.companyName.trim() ? `نماینده ${params.companyName.trim()}` : 'سرنخ وب',
        contactTypes: ['prospect'],
        source: `landing:${lp.slug}`,
      });

      const leadRes = crm.createLead({
        title: `ورودی لندینگ «${lp.title}» — ${params.fullName.trim()}`,
        contactId: ctRes.id ?? null,
        sourceType: 'form_submission',
        campaignId: lp.linkedCampaignId,
        priority: 'medium',
        description: params.notes.trim() || `ثبت‌شده از صفحه فرود /lp/${lp.slug}`,
      });

      updateRepo((prev) => ({
        ...prev,
        crmLandingPages: (prev.crmLandingPages ?? []).map((x) =>
          x.id === lp.id
            ? {
                ...x,
                viewsCount: x.viewsCount + 1,
                conversionsCount: x.conversionsCount + 1,
                updatedAt: today,
              }
            : x
        ),
      }));

      triggerAutomationEvent({
        triggerEvent: 'lead_created',
        entityRef: `lead:${leadRes.id ?? lp.id}`,
        entityLabel: params.fullName.trim(),
        context: { sourceType: 'form_submission', priority: 'medium' },
      });

      pushToast({ tone: 'success', title: 'سرنخ از لندینگ جذب و در CRM ثبت شد' });
      return { ok: true, message: 'سرنخ ثبت شد.', id: leadRes.id };
    },
    [landingPages, crm, updateRepo, today, triggerAutomationEvent, pushToast]
  );

  const executeBulkCampaignDispatch = useCallback(
    (params: {
      title: string;
      segmentId: string;
      campaignId: string | null;
      templateId: string | null;
      channel: CRMBulkDispatchChannel;
      subject: string;
      body: string;
    }): MutationOutcome => {
      const seg = crm.wsSegments.find((s) => s.id === params.segmentId);
      if (!seg) return { ok: false, message: 'سگمنت مخاطبان را انتخاب کنید.' };
      if (!params.title.trim() || !params.body.trim()) {
        return { ok: false, message: 'عنوان و متن پیام الزامی است.' };
      }
      const matchedContacts = crm.evaluateSegment(seg);
      const { eligible, skippedOptOut } = filterBulkDispatchRecipients({
        contacts: matchedContacts,
        profiles: contactProfiles,
        channel: params.channel,
      });

      const id = makeId('crm-bd');
      const stamp = nowStamp();
      updateRepo((prev) => ({
        ...prev,
        crmBulkDispatches: [
          {
            id,
            workspaceId: activeWorkspaceId,
            title: params.title.trim(),
            campaignId: params.campaignId,
            segmentId: seg.id,
            templateId: params.templateId,
            channel: params.channel,
            subject: params.subject.trim() || params.title.trim(),
            bodySnapshot: params.body.trim(),
            targetedCount: matchedContacts.length,
            eligibleCount: eligible.length,
            skippedOptOutCount: skippedOptOut.length,
            status: 'completed_simulated',
            executedByName: actorName,
            executedAt: today,
          },
          ...(prev.crmBulkDispatches ?? []),
        ],
        crmMessageQueue: [
          ...eligible.map((ct) => ({
            id: makeId('crm-mq-bd'),
            workspaceId: activeWorkspaceId,
            channel: (params.channel === 'sms' ? 'sms' : 'email') as 'email' | 'sms',
            recipient: ct.emailAddresses[0]?.value || ct.phoneNumbers[0]?.value || ct.displayName,
            subjectOrEvent: params.subject.trim() || params.title.trim(),
            payloadPreview: renderTemplateText(params.body, {
              contactName: ct.displayName,
              ownerName: actorName,
            }),
            status: 'delivered_sim' as const,
            attempts: 1,
            lastError: null,
            createdAt: stamp,
            updatedAt: stamp,
          })),
          ...(prev.crmMessageQueue ?? []),
        ],
      }));
      pushToast({
        tone: 'success',
        title: `ارسال گروهی شبیه‌سازی‌شده برای ${eligible.length} مخاطب در صف ثبت شد`,
      });
      return { ok: true, message: 'ارسال گروهی ثبت شد.', id };
    },
    [crm, contactProfiles, activeWorkspaceId, actorName, today, updateRepo, pushToast]
  );

  const createCustomerJourney = useCallback(
    (params: {
      name: string;
      description: string;
      entryTriggerLabel: string;
      linkedCampaignId: string | null;
      steps: CRMCustomerJourneyStep[];
    }): MutationOutcome => {
      if (!params.name.trim()) return { ok: false, message: 'نام سفر مشتری الزامی است.' };
      const id = makeId('crm-jrn');
      updateRepo((prev) => ({
        ...prev,
        crmCustomerJourneys: [
          {
            id,
            workspaceId: activeWorkspaceId,
            name: params.name.trim(),
            description: params.description.trim() || 'جریان خودکار پرورش سرنخ و تبدیل مشتری',
            entryTriggerLabel: params.entryTriggerLabel.trim() || 'ورود سرنخ جدید',
            linkedCampaignId: params.linkedCampaignId,
            status: 'active',
            steps: params.steps,
            enrolledContactsCount: 12,
            completedContactsCount: 4,
            convertedDealsCount: 2,
            createdAt: today,
            updatedAt: today,
          },
          ...(prev.crmCustomerJourneys ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'نقشه سفر مشتری ایجاد شد' });
      return { ok: true, message: 'سفر مشتری ثبت شد.', id };
    },
    [activeWorkspaceId, today, updateRepo, pushToast]
  );

  const toggleCustomerJourneyStatus = useCallback(
    (journeyId: string): MutationOutcome => {
      updateRepo((prev) => ({
        ...prev,
        crmCustomerJourneys: (prev.crmCustomerJourneys ?? []).map((j) =>
          j.id === journeyId
            ? { ...j, status: j.status === 'active' ? 'paused' : 'active', updatedAt: today }
            : j
        ),
      }));
      return { ok: true, message: 'وضعیت سفر مشتری تغییر کرد.' };
    },
    [today, updateRepo]
  );

  /* ==================== 4. Service Cases: SLA Policies, KB & CSAT ==================== */
  const createSlaPolicy = useCallback(
    (params: {
      name: string;
      priority: CRMServiceCasePriority;
      firstResponseTargetHours: number;
      resolutionTargetHours: number;
      autoEscalateOnBreach: boolean;
    }): MutationOutcome => {
      if (!params.name.trim()) return { ok: false, message: 'عنوان سیاست SLA الزامی است.' };
      const id = makeId('crm-sla');
      updateRepo((prev) => ({
        ...prev,
        crmSlaPolicies: [
          {
            id,
            workspaceId: activeWorkspaceId,
            name: params.name.trim(),
            priority: params.priority,
            firstResponseTargetHours: Math.max(1, Math.round(params.firstResponseTargetHours)),
            resolutionTargetHours: Math.max(2, Math.round(params.resolutionTargetHours)),
            autoEscalateOnBreach: params.autoEscalateOnBreach,
            escalateToUserId: user.id,
            active: true,
            updatedAt: today,
          },
          ...(prev.crmSlaPolicies ?? []).filter(
            (p) => !(p.workspaceId === activeWorkspaceId && p.priority === params.priority)
          ),
        ],
      }));
      pushToast({ tone: 'success', title: 'سیاست SLA ذخیره و جایگزین اولویت شد' });
      return { ok: true, message: 'سیاست SLA ذخیره شد.', id };
    },
    [activeWorkspaceId, user.id, today, updateRepo, pushToast]
  );

  const runSlaBreachCheck = useCallback((): MutationOutcome => {
    const batch = runSlaBreachEscalationBatch({
      workspaceId: activeWorkspaceId,
      cases: repo.crmServiceCases ?? [],
      policies: repo.crmSlaPolicies ?? [],
      referenceDateIso: today,
      actorUserId: user.id,
      actorName: 'پایش خودکار SLA',
    });

    if (batch.escalatedCaseIds.length === 0) {
      pushToast({ tone: 'info', title: 'پایش SLA انجام شد؛ مورد نقض‌شده جدیدی یافت نشد' });
      return { ok: true, message: 'همه پرونده‌ها در محدوده SLA هستند.' };
    }

    const stamp = nowStamp();
    updateRepo((prev) => ({
      ...prev,
      crmServiceCases: batch.updatedCases,
      crmServiceCaseEvents: [...batch.createdEvents, ...(prev.crmServiceCaseEvents ?? [])],
      crmSystemNotifications: [
        {
          id: makeId('crm-ntf-sla'),
          workspaceId: activeWorkspaceId,
          severity: 'danger',
          category: 'sla',
          title: `تشدید خودکار ${batch.escalatedCaseIds.length} پرونده به دلیل نقض SLA`,
          message: 'پرونده‌های دارای تاخیر از مهلت سیاست SLA به‌صورت خودکار به وضعیت تشدیدشده منتقل شدند.',
          relatedPath: '/crm/service-cases',
          read: false,
          createdAt: stamp,
        },
        ...(prev.crmSystemNotifications ?? []),
      ],
    }));

    triggerAutomationEvent({
      triggerEvent: 'service_case_sla_breached',
      entityRef: batch.escalatedCaseIds.join(','),
      entityLabel: `${batch.escalatedCaseIds.length} پرونده نقض SLA`,
      context: { priority: 'urgent' },
    });

    pushToast({
      tone: 'warning',
      title: `${batch.escalatedCaseIds.length} پرونده به دلیل نقض SLA تشدید شد`,
    });
    return { ok: true, message: 'پایش و تشدید SLA اجرا شد.' };
  }, [activeWorkspaceId, repo.crmServiceCases, repo.crmSlaPolicies, today, user.id, updateRepo, triggerAutomationEvent, pushToast]);

  const createKnowledgeArticle = useCallback(
    (params: {
      title: string;
      category: CRMKnowledgeArticle['category'];
      summary: string;
      content: string;
      tagsCsv: string;
      relatedCaseTypes: CRMServiceCaseType[];
    }): MutationOutcome => {
      if (!params.title.trim() || !params.content.trim()) {
        return { ok: false, message: 'عنوان و متن مقاله پایگاه دانش الزامی است.' };
      }
      const id = makeId('crm-kb');
      const code = `KB-${String(knowledgeArticles.length + 105)}`;
      updateRepo((prev) => ({
        ...prev,
        crmKnowledgeArticles: [
          {
            id,
            workspaceId: activeWorkspaceId,
            code,
            title: params.title.trim(),
            category: params.category,
            summary: params.summary.trim() || params.content.trim().slice(0, 90),
            content: params.content.trim(),
            tags: params.tagsCsv
              .split(/[،,]/)
              .map((t) => t.trim())
              .filter(Boolean),
            relatedCaseTypes: params.relatedCaseTypes.length > 0 ? params.relatedCaseTypes : ['inquiry'],
            published: true,
            helpfulCount: 0,
            usedInCasesCount: 0,
            authorName: actorName,
            updatedAt: today,
          },
          ...(prev.crmKnowledgeArticles ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: `مقاله ${code} در پایگاه دانش CRM منتشر شد` });
      return { ok: true, message: 'مقاله ثبت شد.', id };
    },
    [knowledgeArticles.length, activeWorkspaceId, actorName, today, updateRepo, pushToast]
  );

  const attachKbArticleToServiceCase = useCallback(
    (caseId: string, articleId: string): MutationOutcome => {
      const art = knowledgeArticles.find((a) => a.id === articleId);
      if (!art) return { ok: false, message: 'مقاله یافت نشد.' };
      updateRepo((prev) => ({
        ...prev,
        crmKnowledgeArticles: (prev.crmKnowledgeArticles ?? []).map((a) =>
          a.id === articleId
            ? { ...a, usedInCasesCount: a.usedInCasesCount + 1, helpfulCount: a.helpfulCount + 1 }
            : a
        ),
        crmServiceCaseEvents: [
          {
            id: makeId('crm-ce-kb'),
            workspaceId: activeWorkspaceId,
            caseId,
            eventType: 'customer_update',
            actorUserId: user.id,
            actorName,
            summary: `ارسال مقاله پایگاه دانش [${art.code}] «${art.title}»: ${art.summary}`,
            isInternal: false,
            createdAt: today,
          },
          ...(prev.crmServiceCaseEvents ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'مقاله پایگاه دانش به پاسخ پرونده پیوست شد' });
      return { ok: true, message: 'مقاله در پرونده ثبت شد.' };
    },
    [knowledgeArticles, activeWorkspaceId, user.id, actorName, today, updateRepo, pushToast]
  );

  const submitCaseSatisfactionFeedback = useCallback(
    (params: { caseId: string; csatScore: number; npsScore: number; comment: string }): MutationOutcome => {
      const sc = serviceCases.find((c) => c.id === params.caseId);
      if (!sc) return { ok: false, message: 'پرونده یافت نشد.' };
      const id = makeId('crm-csat');
      updateRepo((prev) => ({
        ...prev,
        crmCaseFeedbacks: [
          {
            id,
            workspaceId: activeWorkspaceId,
            caseId: sc.id,
            contactId: sc.contactId,
            csatScore: Math.max(1, Math.min(5, Math.round(params.csatScore))),
            npsScore: Math.max(0, Math.min(10, Math.round(params.npsScore))),
            comment: params.comment.trim() || 'ثبت رضایت مشتری پس از حل پرونده',
            submittedAt: today,
          },
          ...(prev.crmCaseFeedbacks ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'امتیاز رضایت مشتری (CSAT / NPS) ثبت شد' });
      return { ok: true, message: 'بازخورد ثبت شد.', id };
    },
    [serviceCases, activeWorkspaceId, today, updateRepo, pushToast]
  );

  /* ==================== 5. Attachments, Call Center Softphone & Omnichannel Messengers ==================== */
  const addAttachment = useCallback(
    (params: {
      entityType: CRMAttachmentEntityType;
      entityId: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      dataUrl: string | null;
      note: string;
    }): MutationOutcome => {
      if (!params.fileName.trim() || !params.entityId) {
        return { ok: false, message: 'نام فایل و موجودیت هدف الزامی است.' };
      }
      const id = makeId('crm-att');
      updateRepo((prev) => ({
        ...prev,
        crmAttachments: [
          {
            id,
            workspaceId: activeWorkspaceId,
            entityType: params.entityType,
            entityId: params.entityId,
            fileName: params.fileName.trim(),
            mimeType: params.mimeType || 'application/octet-stream',
            sizeBytes: Math.max(0, Math.round(params.sizeBytes)),
            dataUrl: params.dataUrl,
            note: params.note.trim(),
            uploadedByUserId: user.id,
            uploadedByName: actorName,
            uploadedAt: today,
          },
          ...(prev.crmAttachments ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: `پیوست «${params.fileName}» ثبت شد` });
      return { ok: true, message: 'پیوست ثبت شد.', id };
    },
    [activeWorkspaceId, user.id, actorName, today, updateRepo, pushToast]
  );

  const deleteAttachment = useCallback(
    (attachmentId: string): MutationOutcome => {
      updateRepo((prev) => ({
        ...prev,
        crmAttachments: (prev.crmAttachments ?? []).filter((a) => a.id !== attachmentId),
      }));
      pushToast({ tone: 'info', title: 'پیوست حذف شد' });
      return { ok: true, message: 'پیوست حذف شد.' };
    },
    [updateRepo, pushToast]
  );

  const logCallCenterSession = useCallback(
    (params: {
      contactId: string | null;
      phoneNumber: string;
      direction: 'outbound' | 'inbound';
      durationSeconds: number;
      disposition: string;
      notes: string;
    }): MutationOutcome => {
      const dirLabel = params.direction === 'outbound' ? 'خروجی' : 'ورودی';
      const summary = `تماس ${dirLabel} (${params.phoneNumber}) · مدت: ${params.durationSeconds} ثانیه · نتیجه: ${params.disposition}${params.notes.trim() ? ` — ${params.notes.trim()}` : ''}`;

      crm.logInteraction({
        contactId: params.contactId,
        interactionType: 'manual_call_log',
        communicationMode: 'simulated',
        summary,
      });
      crm.createActivity({
        activityType: 'call',
        title: `تماس ${dirLabel}: ${params.phoneNumber} (${params.disposition})`,
        description: summary,
        contactId: params.contactId,
        assignedUserId: user.id,
        scheduledAt: today,
      });
      pushToast({ tone: 'success', title: 'گزارش تماس مرکز تماس در تاریخچه مخاطب ثبت شد' });
      return { ok: true, message: 'تماس ثبت شد.' };
    },
    [crm, user.id, today, pushToast]
  );

  const replyMessengerThread = useCallback(
    (threadId: string, body: string): MutationOutcome => {
      if (!body.trim()) return { ok: false, message: 'متن پیام الزامی است.' };
      const stamp = nowStamp();
      const th = messengerThreads.find((t) => t.id === threadId);
      updateRepo((prev) => ({
        ...prev,
        crmMessengerThreads: (prev.crmMessengerThreads ?? []).map((t) =>
          t.id === threadId
            ? {
                ...t,
                lastMessageAt: stamp,
                status: 'waiting_customer',
                messages: [
                  ...t.messages,
                  {
                    id: makeId('mmsg'),
                    threadId,
                    sender: 'agent',
                    senderName: actorName,
                    body: body.trim(),
                    sentAt: stamp,
                  },
                ],
              }
            : t
        ),
        crmMessageQueue: [
          {
            id: makeId('crm-mq-msg'),
            workspaceId: activeWorkspaceId,
            channel: 'messenger',
            recipient: th?.handleOrPhone ?? threadId,
            subjectOrEvent: `پاسخ ${th?.channel ?? 'پیام‌رسان'}`,
            payloadPreview: body.trim(),
            status: 'delivered_sim',
            attempts: 1,
            lastError: null,
            createdAt: stamp,
            updatedAt: stamp,
          },
          ...(prev.crmMessageQueue ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'پاسخ در گفتگوی پیام‌رسان (شبیه‌سازی) ثبت شد' });
      return { ok: true, message: 'پیام ثبت شد.' };
    },
    [messengerThreads, actorName, activeWorkspaceId, updateRepo, pushToast]
  );

  const createMessengerThread = useCallback(
    (params: { contactId: string | null; contactName: string; channel: CRMMessengerChannel; handleOrPhone: string; firstMessage: string }): MutationOutcome => {
      if (!params.contactName.trim() || !params.firstMessage.trim()) {
        return { ok: false, message: 'نام مخاطب و پیام اولیه الزامی است.' };
      }
      const id = makeId('crm-msgth');
      const stamp = nowStamp();
      updateRepo((prev) => ({
        ...prev,
        crmMessengerThreads: [
          {
            id,
            workspaceId: activeWorkspaceId,
            channel: params.channel,
            contactId: params.contactId,
            contactName: params.contactName.trim(),
            handleOrPhone: params.handleOrPhone.trim() || '—',
            status: 'open',
            assignedUserId: user.id,
            assignedUserName: actorName,
            lastMessageAt: stamp,
            messages: [
              {
                id: makeId('mmsg'),
                threadId: id,
                sender: 'agent',
                senderName: actorName,
                body: params.firstMessage.trim(),
                sentAt: stamp,
              },
            ],
          },
          ...(prev.crmMessengerThreads ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'گفتگوی جدید پیام‌رسان ایجاد شد' });
      return { ok: true, message: 'گفتگو ایجاد شد.', id };
    },
    [activeWorkspaceId, user.id, actorName, updateRepo, pushToast]
  );

  const sendTemplatedDirectMessage = useCallback(
    (params: {
      contactId: string;
      channel: 'email' | 'sms';
      subject: string;
      body: string;
    }): MutationOutcome => {
      const ct = crm.wsActiveContacts.find((c) => c.id === params.contactId);
      if (!ct) return { ok: false, message: 'مخاطب یافت نشد.' };
      const prof = contactProfiles.find((p) => p.contactId === ct.id);
      if (params.channel === 'email' && prof?.contactPreferences.doNotEmail) {
        return { ok: false, message: 'ارسال ایمیل برای این مخاطب طبق ترجیح عدم تماس (DoNotEmail) مسدود است.' };
      }
      if (params.channel === 'sms' && prof?.contactPreferences.doNotCall) {
        return { ok: false, message: 'ارسال پیامک/تماس برای این مخاطب طبق ترجیح عدم تماس (DoNotCall) مسدود است.' };
      }
      const co = crm.wsCompanies.find((c) => c.id === ct.companyId);
      const renderedBody = renderTemplateText(params.body, {
        contactName: ct.displayName,
        companyName: co?.name ?? 'مشتری گرامی',
        ownerName: ct.ownerName ?? actorName,
      });
      const renderedSubject = renderTemplateText(params.subject || 'پیام CRM', {
        contactName: ct.displayName,
        companyName: co?.name ?? 'مشتری گرامی',
        ownerName: ct.ownerName ?? actorName,
      });

      const stamp = nowStamp();
      const recipient =
        params.channel === 'email'
          ? ct.emailAddresses[0]?.value || ct.displayName
          : ct.phoneNumbers[0]?.value || ct.displayName;

      updateRepo((prev) => ({
        ...prev,
        crmMessageQueue: [
          {
            id: makeId('crm-mq-dm'),
            workspaceId: activeWorkspaceId,
            channel: params.channel,
            recipient,
            subjectOrEvent: renderedSubject,
            payloadPreview: renderedBody,
            status: 'queued',
            attempts: 0,
            lastError: null,
            createdAt: stamp,
            updatedAt: stamp,
          },
          ...(prev.crmMessageQueue ?? []),
        ],
      }));

      crm.logInteraction({
        contactId: ct.id,
        interactionType: params.channel === 'email' ? 'email_record' : 'conversation_note',
        communicationMode: 'simulated',
        summary: `[${params.channel === 'email' ? 'ایمیل' : 'پیامک'} صف‌شده — شبیه‌سازی] ${renderedSubject}: ${renderedBody}`,
      });

      pushToast({ tone: 'success', title: 'پیام با متغیرهای مخاطب در صف ارسال (شبیه‌سازی) قرار گرفت' });
      return { ok: true, message: 'پیام در صف ثبت شد.' };
    },
    [crm, contactProfiles, actorName, activeWorkspaceId, updateRepo, pushToast]
  );

  /* ==================== 6. Automation, Reminders, Notifications, Webhooks, Queue, API Keys ==================== */
  const createAutomationRule = useCallback(
    (params: {
      name: string;
      triggerEvent: CRMAutomationTriggerEvent;
      conditionField: 'none' | 'priority_high_urgent' | 'expected_value_over_50m' | 'source_form_or_landing';
      actionType: CRMAutomationActionType;
      actionSummary: string;
      templateId: string | null;
    }): MutationOutcome => {
      if (!hasPermission('manage_crm_settings')) return { ok: false, message: 'مجوز تعریف قانون اتوماسیون را ندارید.' };
      if (!params.name.trim()) return { ok: false, message: 'عنوان قانون الزامی است.' };
      const id = makeId('crm-auto');
      updateRepo((prev) => ({
        ...prev,
        crmAutomationRules: [
          {
            id,
            workspaceId: activeWorkspaceId,
            name: params.name.trim(),
            active: true,
            triggerEvent: params.triggerEvent,
            conditionField: params.conditionField,
            actionType: params.actionType,
            actionSummary: params.actionSummary.trim() || 'اجرای اقدام خودکار بر اساس رویداد CRM',
            templateId: params.templateId,
            executionCount: 0,
            lastExecutedAt: null,
            createdAt: today,
          },
          ...(prev.crmAutomationRules ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'قانون اتوماسیون شرطی ایجاد شد' });
      return { ok: true, message: 'قانون اتوماسیون ذخیره شد.', id };
    },
    [hasPermission, activeWorkspaceId, today, updateRepo, pushToast]
  );

  const toggleAutomationRule = useCallback(
    (ruleId: string): MutationOutcome => {
      updateRepo((prev) => ({
        ...prev,
        crmAutomationRules: (prev.crmAutomationRules ?? []).map((r) =>
          r.id === ruleId ? { ...r, active: !r.active } : r
        ),
      }));
      return { ok: true, message: 'وضعیت قانون تغییر کرد.' };
    },
    [updateRepo]
  );

  const createReminder = useCallback(
    (params: {
      title: string;
      entityType: CRMEntityType | 'service_case' | 'contract' | 'activity';
      entityId: string;
      dueAt: string;
      channel: 'in_app' | 'email_sim' | 'sms_sim';
    }): MutationOutcome => {
      if (!params.title.trim()) return { ok: false, message: 'عنوان یادآور الزامی است.' };
      const id = makeId('crm-rem');
      updateRepo((prev) => ({
        ...prev,
        crmReminders: [
          {
            id,
            workspaceId: activeWorkspaceId,
            title: params.title.trim(),
            entityType: params.entityType,
            entityId: params.entityId || 'general',
            dueAt: params.dueAt || `${today} 11:00`,
            channel: params.channel,
            assignedUserId: user.id,
            assignedUserName: actorName,
            status: 'pending',
            createdAt: today,
          },
          ...(prev.crmReminders ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'یادآور زمان‌بندی‌شده ثبت شد' });
      return { ok: true, message: 'یادآور ثبت شد.', id };
    },
    [activeWorkspaceId, today, user.id, actorName, updateRepo, pushToast]
  );

  const updateReminderStatus = useCallback(
    (reminderId: string, status: 'pending' | 'completed' | 'snoozed'): MutationOutcome => {
      updateRepo((prev) => ({
        ...prev,
        crmReminders: (prev.crmReminders ?? []).map((r) =>
          r.id === reminderId ? { ...r, status } : r
        ),
      }));
      return { ok: true, message: 'وضعیت یادآور به‌روزرسانی شد.' };
    },
    [updateRepo]
  );

  const markNotificationRead = useCallback(
    (notificationId: string) => {
      updateRepo((prev) => ({
        ...prev,
        crmSystemNotifications: (prev.crmSystemNotifications ?? []).map((n) =>
          n.id === notificationId ? { ...n, read: true } : n
        ),
      }));
    },
    [updateRepo]
  );

  const markAllNotificationsRead = useCallback(() => {
    updateRepo((prev) => ({
      ...prev,
      crmSystemNotifications: (prev.crmSystemNotifications ?? []).map((n) =>
        n.workspaceId === activeWorkspaceId ? { ...n, read: true } : n
      ),
    }));
  }, [activeWorkspaceId, updateRepo]);

  const createWebhookEndpoint = useCallback(
    (params: { name: string; targetUrl: string; events: CRMAutomationTriggerEvent[] }): MutationOutcome => {
      if (!hasPermission('manage_crm_settings')) return { ok: false, message: 'مجوز ثبت وب‌هوک را ندارید.' };
      if (!params.name.trim() || !params.targetUrl.trim()) {
        return { ok: false, message: 'نام و آدرس وب‌هوک الزامی است.' };
      }
      const id = makeId('crm-wh');
      updateRepo((prev) => ({
        ...prev,
        crmWebhookEndpoints: [
          {
            id,
            workspaceId: activeWorkspaceId,
            name: params.name.trim(),
            targetUrl: params.targetUrl.trim(),
            secretHint: `whsec_••••${Math.random().toString(16).slice(2, 6)}`,
            subscribedEvents: params.events.length > 0 ? params.events : ['lead_created', 'opportunity_won'],
            active: true,
            lastStatusCode: null,
            lastTriggeredAt: null,
            createdAt: today,
          },
          ...(prev.crmWebhookEndpoints ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'نقطه پایانی وب‌هوک ثبت شد' });
      return { ok: true, message: 'وب‌هوک ثبت شد.', id };
    },
    [hasPermission, activeWorkspaceId, today, updateRepo, pushToast]
  );

  const testFireWebhook = useCallback(
    (webhookId: string): MutationOutcome => {
      const wh = webhookEndpoints.find((w) => w.id === webhookId);
      if (!wh) return { ok: false, message: 'وب‌هوک یافت نشد.' };
      const stamp = nowStamp();
      updateRepo((prev) => ({
        ...prev,
        crmWebhookEndpoints: (prev.crmWebhookEndpoints ?? []).map((w) =>
          w.id === webhookId ? { ...w, lastStatusCode: 200, lastTriggeredAt: stamp } : w
        ),
        crmMessageQueue: [
          {
            id: makeId('crm-mq-test'),
            workspaceId: activeWorkspaceId,
            channel: 'webhook',
            recipient: wh.targetUrl,
            subjectOrEvent: 'webhook.ping_test',
            payloadPreview: JSON.stringify({ ping: true, webhookName: wh.name, sentAt: stamp }),
            status: 'delivered_sim',
            attempts: 1,
            lastError: null,
            createdAt: stamp,
            updatedAt: stamp,
          },
          ...(prev.crmMessageQueue ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'ارسال آزمایشی وب‌هوک با موفقیت شبیه‌سازی شد (HTTP 200)' });
      return { ok: true, message: 'تست وب‌هوک ثبت شد.' };
    },
    [webhookEndpoints, activeWorkspaceId, updateRepo, pushToast]
  );

  const processMessageQueueBatch = useCallback((): MutationOutcome => {
    const stamp = nowStamp();
    let count = 0;
    updateRepo((prev) => ({
      ...prev,
      crmMessageQueue: (prev.crmMessageQueue ?? []).map((item) => {
        if (item.workspaceId !== activeWorkspaceId || item.status !== 'queued') return item;
        count += 1;
        return {
          ...item,
          status: 'delivered_sim' as const,
          attempts: item.attempts + 1,
          updatedAt: stamp,
        };
      }),
    }));
    pushToast({
      tone: count > 0 ? 'success' : 'info',
      title: count > 0 ? `${count} پیام در صف به وضعیت ارسال‌شده (شبیه‌سازی) پردازش شد` : 'پیام در انتظاری در صف وجود ندارد',
    });
    return { ok: true, message: 'صف پیام پردازش شد.' };
  }, [activeWorkspaceId, updateRepo, pushToast]);

  const createApiKey = useCallback(
    (params: { name: string; scopes: CRMApiScope[] }): { outcome: MutationOutcome; rawKeyOnce?: string } => {
      if (!hasPermission('manage_crm_settings')) {
        return { outcome: { ok: false, message: 'مجوز ساخت کلید API را ندارید.' } };
      }
      if (!params.name.trim()) {
        return { outcome: { ok: false, message: 'عنوان کلید API الزامی است.' } };
      }
      const id = makeId('crm-key');
      const prefix = `tdb_${Math.random().toString(36).slice(2, 8)}`;
      const secretTail = Math.random().toString(36).slice(2, 14);
      const rawKeyOnce = `${prefix}_${secretTail}`;
      updateRepo((prev) => ({
        ...prev,
        crmApiKeys: [
          {
            id,
            workspaceId: activeWorkspaceId,
            name: params.name.trim(),
            keyPrefix: prefix,
            maskedKey: `${prefix}••••••••••••${secretTail.slice(-4)}`,
            scopes: params.scopes.length > 0 ? params.scopes : ['contacts:read'],
            status: 'active',
            lastUsedAt: null,
            createdByName: actorName,
            createdAt: today,
          },
          ...(prev.crmApiKeys ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'کلید API جدید با موفقیت صادر شد' });
      return { outcome: { ok: true, message: 'کلید API صادر شد.', id }, rawKeyOnce };
    },
    [hasPermission, activeWorkspaceId, actorName, today, updateRepo, pushToast]
  );

  const revokeApiKey = useCallback(
    (keyId: string): MutationOutcome => {
      updateRepo((prev) => ({
        ...prev,
        crmApiKeys: (prev.crmApiKeys ?? []).map((k) =>
          k.id === keyId ? { ...k, status: 'revoked' as const } : k
        ),
      }));
      pushToast({ tone: 'warning', title: 'کلید API ابطال شد' });
      return { ok: true, message: 'کلید ابطال شد.' };
    },
    [updateRepo, pushToast]
  );

  /* ==================== 7. Custom Reports, Share Links, Form Layouts, Templates ==================== */
  const saveCustomReport = useCallback(
    (params: {
      name: string;
      description: string;
      source: CRMCustomReportSource;
      selectedColumns: string[];
      statusFilter: string;
      groupByField: string | null;
    }): MutationOutcome => {
      if (!params.name.trim()) return { ok: false, message: 'نام گزارش سفارشی الزامی است.' };
      const id = makeId('crm-crep');
      updateRepo((prev) => ({
        ...prev,
        crmCustomReports: [
          {
            id,
            workspaceId: activeWorkspaceId,
            name: params.name.trim(),
            description: params.description.trim() || 'گزارش سفارشی ذخیره‌شده CRM',
            source: params.source,
            selectedColumns: params.selectedColumns,
            statusFilter: params.statusFilter || 'all',
            groupByField: params.groupByField,
            createdByName: actorName,
            createdAt: today,
            updatedAt: today,
          },
          ...(prev.crmCustomReports ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'گزارش سفارشی ذخیره شد' });
      return { ok: true, message: 'گزارش ذخیره شد.', id };
    },
    [activeWorkspaceId, actorName, today, updateRepo, pushToast]
  );

  const createSharedReportLink = useCallback(
    (params: { reportId: string | null; reportTitle: string; accessScope: 'workspace_members' | 'readonly_link'; expiresAt: string }): MutationOutcome => {
      const id = makeId('crm-shl');
      const token = `shr-${Math.random().toString(36).slice(2, 10)}`;
      updateRepo((prev) => ({
        ...prev,
        crmSharedReportLinks: [
          {
            id,
            workspaceId: activeWorkspaceId,
            reportId: params.reportId,
            reportTitle: params.reportTitle.trim() || 'گزارش مدیریتی CRM',
            shareToken: token,
            shareUrl: `/crm/reports?share=${token}`,
            accessScope: params.accessScope,
            expiresAt: params.expiresAt || '2026-12-30',
            active: true,
            createdByName: actorName,
            createdAt: today,
          },
          ...(prev.crmSharedReportLinks ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'لینک اشتراک‌گذاری گزارش ساخته شد' });
      return { ok: true, message: 'لینک ساخته شد.', id };
    },
    [activeWorkspaceId, actorName, today, updateRepo, pushToast]
  );

  const revokeSharedReportLink = useCallback(
    (linkId: string): MutationOutcome => {
      updateRepo((prev) => ({
        ...prev,
        crmSharedReportLinks: (prev.crmSharedReportLinks ?? []).map((l) =>
          l.id === linkId ? { ...l, active: false } : l
        ),
      }));
      return { ok: true, message: 'لینک اشتراک‌گذاری غیرفعال شد.' };
    },
    [updateRepo]
  );

  const updateFormLayoutConfig = useCallback(
    (params: { entityType: CRMEntityType; columnsCount: 1 | 2; fields: CRMFormLayoutFieldConfig[] }): MutationOutcome => {
      if (!hasPermission('manage_crm_settings')) return { ok: false, message: 'مجوز تغییر چیدمان فرم‌ها را ندارید.' };
      updateRepo((prev) => {
        const list = prev.crmFormLayouts ?? [];
        const existing = list.find(
          (l) => l.workspaceId === activeWorkspaceId && l.entityType === params.entityType
        );
        if (existing) {
          return {
            ...prev,
            crmFormLayouts: list.map((l) =>
              l.id === existing.id
                ? { ...l, columnsCount: params.columnsCount, fields: params.fields, updatedAt: today }
                : l
            ),
          };
        }
        return {
          ...prev,
          crmFormLayouts: [
            {
              id: makeId('crm-flay'),
              workspaceId: activeWorkspaceId,
              entityType: params.entityType,
              columnsCount: params.columnsCount,
              fields: params.fields,
              updatedAt: today,
            },
            ...list,
          ],
        };
      });
      pushToast({ tone: 'success', title: 'چیدمان فرم ذخیره شد' });
      return { ok: true, message: 'چیدمان فرم ذخیره شد.' };
    },
    [hasPermission, activeWorkspaceId, today, updateRepo, pushToast]
  );

  const createMessageTemplate = useCallback(
    (params: { name: string; category: CRMTemplateCategory; subject: string; body: string }): MutationOutcome => {
      if (!params.name.trim() || !params.body.trim()) {
        return { ok: false, message: 'نام قالب و متن الگو الزامی است.' };
      }
      const vars = Array.from(new Set((params.body + ' ' + params.subject).match(/\{\{(\w+)\}\}/g)?.map((m) => m.slice(2, -2)) ?? []));
      const id = makeId('crm-tpl');
      updateRepo((prev) => ({
        ...prev,
        crmMessageTemplates: [
          {
            id,
            workspaceId: activeWorkspaceId,
            name: params.name.trim(),
            category: params.category,
            subject: params.subject.trim() || params.name.trim(),
            body: params.body.trim(),
            variables: vars,
            active: true,
            updatedAt: today,
          },
          ...(prev.crmMessageTemplates ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'قالب پیام/سند جدید ذخیره شد' });
      return { ok: true, message: 'قالب ذخیره شد.', id };
    },
    [activeWorkspaceId, today, updateRepo, pushToast]
  );

  const toggleMessageTemplateActive = useCallback(
    (templateId: string): MutationOutcome => {
      updateRepo((prev) => ({
        ...prev,
        crmMessageTemplates: (prev.crmMessageTemplates ?? []).map((t) =>
          t.id === templateId ? { ...t, active: !t.active, updatedAt: today } : t
        ),
      }));
      return { ok: true, message: 'وضعیت قالب تغییر کرد.' };
    },
    [today, updateRepo]
  );

  return {
    // Collections
    products,
    pricebooks,
    salesOrders,
    contracts,
    landingPages,
    bulkDispatches,
    customerJourneys,
    slaPolicies,
    knowledgeArticles,
    caseFeedbacks,
    attachments,
    messengerThreads,
    automationRules,
    automationLogs,
    reminders,
    systemNotifications,
    webhookEndpoints,
    messageQueue,
    apiKeys,
    customReports,
    sharedReportLinks,
    formLayouts,
    messageTemplates,
    // Derived Summaries
    caseSatisfactionSummary,
    unreadNotificationsCount,
    pendingRemindersCount,
    // Mutations
    triggerAutomationEvent,
    createProduct,
    toggleProductActive,
    createPricebook,
    createSalesOrderFromProposal,
    createDirectSalesOrder,
    transitionSalesOrderStatus,
    createCustomerContract,
    activateCustomerContract,
    renewCustomerContract,
    terminateCustomerContract,
    createLandingPage,
    submitLandingPageLead,
    executeBulkCampaignDispatch,
    createCustomerJourney,
    toggleCustomerJourneyStatus,
    createSlaPolicy,
    runSlaBreachCheck,
    createKnowledgeArticle,
    attachKbArticleToServiceCase,
    submitCaseSatisfactionFeedback,
    addAttachment,
    deleteAttachment,
    logCallCenterSession,
    replyMessengerThread,
    createMessengerThread,
    sendTemplatedDirectMessage,
    createAutomationRule,
    toggleAutomationRule,
    createReminder,
    updateReminderStatus,
    markNotificationRead,
    markAllNotificationsRead,
    createWebhookEndpoint,
    testFireWebhook,
    processMessageQueueBatch,
    createApiKey,
    revokeApiKey,
    saveCustomReport,
    createSharedReportLink,
    revokeSharedReportLink,
    updateFormLayoutConfig,
    createMessageTemplate,
    toggleMessageTemplateActive,
  };
}

export type UseCrmExtendedReturn = ReturnType<typeof useCrmExtended>;
