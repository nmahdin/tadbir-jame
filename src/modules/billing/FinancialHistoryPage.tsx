import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Eye, FileText, Printer } from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import {
  formatToman,
  hasVerifiedPermission,
  toPersianDigits,
} from '../../core/logic/platformRules';
import type { BillingOwnerType, FinancialDocument } from '../../core/types';
import {
  OceanButton,
  OceanPanel,
  OceanStatusBadge,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import {
  OceanBackendNotice,
  OceanDrawer,
  OceanForbiddenState,
} from '../../shared/ocean-ui/OceanOverlays';
import { OceanColumn, OceanDataTable } from '../../shared/ocean-ui/OceanDataTable';

export const FinancialHistoryPage: React.FC<{ ownerScope: BillingOwnerType }> = ({ ownerScope }) => {
  const { organizationId } = useParams<{ organizationId?: string }>();
  const navigate = useNavigate();
  const { user, organizations, documents, isBackendConnected } = useTadbir();

  const [selectedDoc, setSelectedDoc] = useState<FinancialDocument | null>(null);

  const org = useMemo(
    () => (ownerScope === 'organization' ? organizations.find((o) => o.id === organizationId) ?? null : null),
    [ownerScope, organizations, organizationId]
  );

  if (ownerScope === 'organization') {
    if (!org) {
      return (
        <PageSurface>
          <OceanForbiddenState title="سازمان یافت نشد" />
        </PageSurface>
      );
    }
    const canView = hasVerifiedPermission(org.myPermissions, 'organization', 'organization.billing.view');
    if (!canView) {
      return (
        <PageSurface>
          <OceanForbiddenState
            title="دسترسی به اسناد مالی سازمان مجاز نیست"
            permissionKey="organization.billing.view"
          />
        </PageSurface>
      );
    }
  }

  const ownerId = ownerScope === 'organization' ? org!.id : user.id;
  const basePath = ownerScope === 'organization' ? `/organizations/${org!.id}/billing` : '/billing';
  const scopedDocs = documents.filter((d) => d.ownerType === ownerScope && d.ownerId === ownerId);

  const columns: OceanColumn<FinancialDocument>[] = [
    {
      id: 'docNumber',
      label: 'شماره سند',
      sortable: true,
      sortValue: (row) => row.documentNumber,
      render: (row) => (
        <div>
          <p dir="ltr" className="font-mono text-[12.5px] font-semibold text-[var(--ocean-ink)] text-right">
            {row.documentNumber}
          </p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">سفارش: {row.orderNumber}</p>
        </div>
      ),
    },
    {
      id: 'type',
      label: 'نوع سند',
      groupValue: (row) => (row.documentType === 'invoice' ? 'صورت‌حساب' : 'رسید پرداخت'),
      render: (row) => (
        <span className="inline-flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-[var(--ocean-primary)]" />
          {row.documentType === 'invoice' ? 'صورت‌حساب رسمی' : 'رسید پرداخت'}
        </span>
      ),
    },
    {
      id: 'amount',
      label: 'مبلغ کل',
      sortable: true,
      sortValue: (row) => row.finalAmountToman,
      render: (row) => <span className="tabular-nums font-semibold">{formatToman(row.finalAmountToman)}</span>,
    },
    {
      id: 'issuedAt',
      label: 'تاریخ صدور',
      hideInSimple: true,
      sortable: true,
      sortValue: (row) => row.issuedAtJalali,
      render: (row) => <span className="text-[12.5px] text-[var(--ocean-ink-muted)]">{row.issuedAtJalali}</span>,
    },
    {
      id: 'status',
      label: 'وضعیت سند',
      groupValue: (row) => row.status,
      render: (row) =>
        row.status === 'issued' ? (
          <OceanStatusBadge tone="success" label="صادرشده" />
        ) : row.status === 'pending_reconciliation' ? (
          <OceanStatusBadge tone="warning" label="در انتظار تطبیق مالی" />
        ) : (
          <OceanStatusBadge tone="danger" label="باطل‌شده" />
        ),
    },
    {
      id: 'actions',
      label: 'مشاهده و چاپ',
      align: 'left',
      render: (row) => (
        <OceanButton
          variant="secondary"
          size="sm"
          icon={<Eye className="w-3.5 h-3.5" />}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedDoc(row);
          }}
        >
          نمای چاپی RTL
        </OceanButton>
      ),
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow={ownerScope === 'organization' ? `اسناد مالی سازمان · ${org?.name}` : 'اسناد مالی حساب شخصی'}
        title="تاریخچه مالی، صورت‌حساب‌ها و رسیدها"
        subtitle="اسناد مالی از تصویر ثابت (Snapshot) ثبت‌شده توسط سرور در قالب قابل چاپ راست‌به‌چپ (RTL) نمایش داده می‌شوند."
        actions={
          <OceanButton
            variant="secondary"
            size="sm"
            icon={<ArrowRight className="w-3.5 h-3.5" />}
            onClick={() => navigate(basePath)}
          >
            بازگشت به اشتراک
          </OceanButton>
        }
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint={`GET /api/v1/billing/${ownerScope}/documents`} compact />
      )}

      <OceanDataTable
        tableId={`financial-history-${ownerScope}-${ownerId}`}
        rows={scopedDocs}
        columns={columns}
        searchPlaceholder="جستجوی شماره سند یا سفارش..."
        searchPredicate={(row, q) =>
          row.documentNumber.toLowerCase().includes(q) ||
          row.orderNumber.toLowerCase().includes(q)
        }
        onRowClick={(row) => setSelectedDoc(row)}
        emptyTitle="سند مالی ثبت نشده است"
        emptyDescription="پس از تکمیل سفارش و تأیید پرداخت توسط سرور، صورت‌حساب و رسید در این فهرست قرار می‌گیرند."
      />

      {/* Printable Backend RTL Snapshot Viewer */}
      <OceanDrawer
        open={Boolean(selectedDoc)}
        onClose={() => setSelectedDoc(null)}
        title={selectedDoc ? `${selectedDoc.documentType === 'invoice' ? 'صورت‌حساب' : 'رسید پرداخت'} ${selectedDoc.documentNumber}` : ''}
        subtitle="نمای چاپی راست‌به‌چپ (RTL Snapshot) — بدون ادعای تولید PDF سمت سرور"
        footer={
          selectedDoc ? (
            <>
              <OceanButton variant="secondary" onClick={() => setSelectedDoc(null)}>
                بستن
              </OceanButton>
              <OceanButton
                variant="primary"
                icon={<Printer className="w-4 h-4" />}
                onClick={() => window.print()}
              >
                چاپ نسخه RTL
              </OceanButton>
            </>
          ) : undefined
        }
      >
        {selectedDoc && (
          <div className="space-y-4 text-[12.5px]">
            <OceanPanel className="space-y-1.5">
              <p className="font-bold text-[13.5px] text-[var(--ocean-ink)]">
                {selectedDoc.sellerInfo.legalName}
              </p>
              <p className="text-[var(--ocean-ink-muted)]">
                شناسه ملی/اقتصادی: {selectedDoc.sellerInfo.taxId}
              </p>
              <p className="text-[var(--ocean-ink-muted)]">{selectedDoc.sellerInfo.address}</p>
            </OceanPanel>

            <div className="grid grid-cols-2 gap-3">
              <OceanPanel className="space-y-1">
                <span className="text-[var(--ocean-ink-muted)] block">خریدار / مالک</span>
                <strong className="text-[var(--ocean-ink)]">{selectedDoc.ownerName}</strong>
              </OceanPanel>
              <OceanPanel className="space-y-1">
                <span className="text-[var(--ocean-ink-muted)] block">تاریخ صدور</span>
                <strong className="text-[var(--ocean-ink)]">{selectedDoc.issuedAtJalali}</strong>
              </OceanPanel>
            </div>

            <div className="rounded-[14px] border border-[var(--ocean-border)] overflow-hidden">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-[var(--ocean-panel)] border-b border-[var(--ocean-border)] text-[11.5px] text-[var(--ocean-ink-secondary)]">
                    <th className="py-2 px-3">شرح ردیف</th>
                    <th className="py-2 px-3">دوره</th>
                    <th className="py-2 px-3">تعداد</th>
                    <th className="py-2 px-3 text-left">مبلغ کل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
                  {selectedDoc.lineItems.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-3 font-medium text-[var(--ocean-ink)]">{item.title}</td>
                      <td className="py-2.5 px-3 text-[var(--ocean-ink-muted)]">{item.periodLabel}</td>
                      <td className="py-2.5 px-3 tabular-nums">{toPersianDigits(item.quantity)}</td>
                      <td className="py-2.5 px-3 text-left tabular-nums font-medium">
                        {formatToman(item.totalToman)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <OceanPanel className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">جمع ردیف‌ها</span>
                <span className="tabular-nums">{formatToman(selectedDoc.subtotalToman)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">تخفیف</span>
                <span className="tabular-nums">{formatToman(selectedDoc.discountToman)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">مالیات بر ارزش افزوده</span>
                <span className="tabular-nums">{formatToman(selectedDoc.taxToman)}</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[var(--ocean-border)] font-bold text-[14px]">
                <span>جمع کل سند</span>
                <span className="tabular-nums text-[var(--ocean-primary)]">
                  {formatToman(selectedDoc.finalAmountToman)}
                </span>
              </div>
            </OceanPanel>
          </div>
        )}
      </OceanDrawer>
    </PageSurface>
  );
};
