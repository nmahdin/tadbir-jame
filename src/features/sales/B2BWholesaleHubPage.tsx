import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellRing, Handshake, Store, TrendingUp } from 'lucide-react';
import { AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { CURRENT_JALALI_TODAY } from '../../domain/jalali';
import { computeB2BRestockReminders, computeConsignmentSummary } from '../../domain/phase8Engines';
import { useAdminStore } from '../../services/store';
import { B2BOrderPortalPage } from './B2BOrderPortalPage';
import { B2BPipelinePage } from './B2BPipelinePage';
import { ConsignmentPage } from './ConsignmentPage';
import { PartnerRestockRemindersPage } from './PartnerRestockRemindersPage';

export type B2BHubTab = 'pipeline' | 'portal' | 'restock' | 'consignment';

const B2B_TAB_ROUTES: Record<B2BHubTab, string> = {
  pipeline: '/sales/b2b-pipeline',
  portal: '/sales/b2b-portal',
  restock: '/sales/restock-reminders',
  consignment: '/sales/consignment',
};

/**
 * Consolidated B2B & Wholesale Partners Hub unifying Pipeline, Order Portal,
 * Automatic Restock Reminders, and Consignment under a single sidebar destination.
 */
export function B2BWholesaleHubPage({ activeTab }: { activeTab: B2BHubTab }) {
  const navigate = useNavigate();
  const { b2bLeads, b2bPreOrders, restockCadences, operationalTasks, consignments } =
    useAdminStore();

  const counts = useMemo(() => {
    const activeLeads = b2bLeads.filter((l) => l.stage !== 'first_wholesale_order').length;
    const pendingOrders = b2bPreOrders.filter((o) => o.status === 'pending_approval').length;
    const overdueRestocks = computeB2BRestockReminders(
      restockCadences,
      CURRENT_JALALI_TODAY,
      operationalTasks
    ).filter((r) => r.urgency === 'overdue').length;
    const activeConsignments = consignments.filter(
      (c) => computeConsignmentSummary(c).onHandAtPartnerQty > 0
    ).length;

    return {
      pipeline: activeLeads,
      portal: pendingOrders,
      restock: overdueRestocks,
      consignment: activeConsignments,
    };
  }, [b2bLeads, b2bPreOrders, consignments, operationalTasks, restockCadences]);

  return (
    <div className="space-y-5">
      <div className="-mt-1">
        <AnimatedTabs
          variant="underline"
          layoutId="b2b-wholesale-hub-tabs"
          ariaLabel="بخش‌های فروش عمده و همکاران"
          activeId={activeTab}
          onChange={(tab) => navigate(B2B_TAB_ROUTES[tab as B2BHubTab])}
          tabs={[
            {
              id: 'pipeline',
              label: 'قیف مذاکرات B2B',
              count: counts.pipeline,
              icon: <TrendingUp className="w-4 h-4" />,
            },
            {
              id: 'portal',
              label: 'پورتال سفارش همکار',
              count: counts.portal,
              icon: <Store className="w-4 h-4" />,
            },
            {
              id: 'restock',
              label: 'یادآور خرید مجدد',
              count: counts.restock,
              icon: <BellRing className="w-4 h-4" />,
            },
            {
              id: 'consignment',
              label: 'حسابداری امانی',
              count: counts.consignment,
              icon: <Handshake className="w-4 h-4" />,
            },
          ]}
        />
      </div>

      {activeTab === 'pipeline' && <B2BPipelinePage />}
      {activeTab === 'portal' && <B2BOrderPortalPage />}
      {activeTab === 'restock' && <PartnerRestockRemindersPage />}
      {activeTab === 'consignment' && <ConsignmentPage />}
    </div>
  );
}
