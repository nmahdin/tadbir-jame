import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileCheck2, Plus, ReceiptText, RotateCcw } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { useAdminStore } from '../../services/store';
import { InvoicesListPage } from '../invoices/InvoicesListPage';
import { SalesReturnsPage } from './SalesReturnsPage';

export type SalesDocumentsTab = 'invoices' | 'proformas' | 'returns';

const TAB_ROUTES: Record<SalesDocumentsTab, string> = {
  invoices: '/sales/invoices',
  proformas: '/sales/proformas',
  returns: '/sales/returns',
};

export function SalesDocumentsHubPage({
  activeTab,
  filterChannel,
}: {
  activeTab: SalesDocumentsTab;
  filterChannel?: 'retail' | 'wholesale';
}) {
  const navigate = useNavigate();
  const { invoices, salesReturns } = useAdminStore();

  const counts = useMemo(() => {
    const proformas = invoices.filter((i) => i.status === 'proforma').length;
    const regularInvoices = invoices.filter((i) => i.status !== 'proforma').length;
    return {
      invoices: regularInvoices,
      proformas,
      returns: salesReturns.length,
    };
  }, [invoices, salesReturns]);

  const headerMeta =
    activeTab === 'proformas'
      ? 'مدیریت پیش‌فاکتورهای رسمی دارای تاریخ اعتبار با تبدیل یک‌کلیکی به فاکتور فروش'
      : activeTab === 'returns'
        ? 'ثبت مرجوعی فروش با تفکیک خودکار کالای سالم (انبار) و آسیب‌دیده (قرنطینه) و کسر از بدهی مشتری'
        : filterChannel === 'wholesale'
          ? 'فهرست اسناد فروش عمده و همکاران با پایش هوشمند مرحله ارسال و تسویه'
          : 'مدیریت متمرکز فاکتورهای فروش، پیش‌فاکتورهای رسمی و اسناد برگشت از فروش در یک فضای یکپارچه';

  return (
    <div className="space-y-6">
      <PageHeader
        title={filterChannel === 'wholesale' ? 'اسناد فروش عمده و همکاران' : 'فاکتورها و اسناد فروش'}
        subtitle={headerMeta}
        eyebrow="فروش و اسناد مالی"
        icon={<ReceiptText className="w-4.5 h-4.5" />}
        actions={
          <Link to="/sales/invoices/new">
            <Button variant="primary" icon={<Plus className="w-4 h-4" />}>
              {activeTab === 'proformas' ? 'صدور پیش‌فاکتور / فاکتور' : 'صدور فاکتور فروش'}
            </Button>
          </Link>
        }
        tabs={
          <AnimatedTabs
            variant="underline"
            layoutId="sales-documents-hub-tabs"
            ariaLabel="بخش‌های اسناد فروش"
            activeId={activeTab}
            onChange={(tab) => navigate(TAB_ROUTES[tab as SalesDocumentsTab])}
            tabs={[
              {
                id: 'invoices',
                label: 'فاکتورهای فروش',
                count: counts.invoices,
                icon: <ReceiptText className="w-4 h-4" />,
              },
              {
                id: 'proformas',
                label: 'پیش‌فاکتورهای رسمی',
                count: counts.proformas,
                icon: <FileCheck2 className="w-4 h-4" />,
              },
              {
                id: 'returns',
                label: 'برگشت از فروش (مرجوعی)',
                count: counts.returns,
                icon: <RotateCcw className="w-4 h-4" />,
              },
            ]}
          />
        }
      />

      {activeTab === 'invoices' && (
        <InvoicesListPage embeddedInHub filterChannel={filterChannel} defaultStatusFilter="all" />
      )}
      {activeTab === 'proformas' && (
        <InvoicesListPage embeddedInHub defaultStatusFilter="proforma" />
      )}
      {activeTab === 'returns' && <SalesReturnsPage embeddedInHub />}
    </div>
  );
}
