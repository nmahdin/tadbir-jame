import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, Plus, RefreshCw } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { AdvancedDataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { useAdminStore } from '../../services/store';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import type { Party, PartyType } from '../../domain/types';
import { QuickCreateCustomerModal } from '../invoices/InvoiceModals';

const TYPE_TITLE: Record<PartyType | 'all', string> = {
  all: 'مدیریت طرف‌های حساب',
  retail_customer: 'مشتریان خرده‌فروشی',
  partner_store: 'فروشگاه‌های همکار و عمده',
  supplier: 'تأمین‌کنندگان و کارگاه‌ها',
};

export function PartiesPage({ defaultFilter = 'all' }: { defaultFilter?: PartyType | 'all' }) {
  const navigate = useNavigate();
  const { parties, priceLists, invoices, purchaseInvoices, quickCreateParty } = useAdminStore();

  const [typeFilter, setTypeFilter] = useState<PartyType | 'all'>(defaultFilter);
  const [cityFilter, setCityFilter] = useState('all');
  const [balanceFilter, setBalanceFilter] = useState<'all' | 'receivable' | 'payable' | 'zero'>(
    'all'
  );
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  React.useEffect(() => {
    setTypeFilter(defaultFilter);
  }, [defaultFilter]);

  const cities = useMemo(
    () => Array.from(new Set(parties.map((p) => p.city))).sort(),
    [parties]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return parties.filter((p) => {
      if (typeFilter !== 'all' && p.type !== typeFilter) return false;
      if (cityFilter !== 'all' && p.city !== cityFilter) return false;
      if (balanceFilter === 'receivable' && p.balanceToman <= 0) return false;
      if (balanceFilter === 'payable' && p.balanceToman >= 0) return false;
      if (balanceFilter === 'zero' && p.balanceToman !== 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.contactPerson.toLowerCase().includes(q) ||
        p.phone.includes(q) ||
        p.code.toLowerCase().includes(q)
      );
    });
  }, [parties, typeFilter, cityFilter, balanceFilter, query]);

  const getPartyVolume = (p: Party) => {
    if (p.type === 'supplier') {
      return purchaseInvoices
        .filter((po) => po.supplierId === p.id)
        .reduce((s, po) => s + po.totalAmount, 0);
    }
    return invoices
      .filter((i) => i.partyId === p.id && i.status === 'issued')
      .reduce((s, i) => s + i.netTotal, 0);
  };

  const handleRefresh = () => {
    setLoading(true);
    window.setTimeout(() => setLoading(false), 400);
  };

  const columns = useMemo<DataTableColumn<Party>[]>(
    () => [
      {
        id: 'name',
        header: 'نام طرف حساب',
        sortable: true,
        sortValue: (p) => p.name,
        csvValue: (p) => p.name,
        render: (p) => (
          <div>
            <Link
              to={`/parties/${p.id}`}
              onClick={(e) => e.stopPropagation()}
              className="font-medium text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)]"
            >
              {p.name}
            </Link>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-0.5">
              <span className="font-mono">{p.code}</span> · {p.categoryLabel} · {p.contactPerson}
            </p>
          </div>
        ),
      },
      {
        id: 'contact',
        header: 'تماس و شهر',
        sortable: true,
        sortValue: (p) => p.city,
        csvValue: (p) => `${p.city} - ${p.phone}`,
        render: (p) => (
          <div className="text-[12.5px]">
            <p className="text-[var(--tadbir-text-primary)] tabular-nums" dir="ltr">
              {p.phone}
            </p>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">{p.city}</p>
          </div>
        ),
      },
      {
        id: 'priceList',
        header: 'لیست قیمت / نقش',
        sortable: true,
        sortValue: (p) => p.priceListName,
        csvValue: (p) => p.priceListName,
        render: (p) => <span className="text-[12.5px] text-[var(--tadbir-text-secondary)]">{p.priceListName}</span>,
      },
      {
        id: 'volume',
        header: 'حجم مبادلات',
        align: 'left',
        sortable: true,
        sortValue: (p) => getPartyVolume(p),
        csvValue: (p) => getPartyVolume(p),
        render: (p) => (
          <span className="tabular-nums font-medium text-[var(--tadbir-text-primary)] whitespace-nowrap">
            {formatToman(getPartyVolume(p))}
          </span>
        ),
      },
      {
        id: 'balance',
        header: 'مانده حساب',
        align: 'left',
        sortable: true,
        sortValue: (p) => p.balanceToman,
        csvValue: (p) => p.balanceToman,
        render: (p) => (
          <div className="tabular-nums whitespace-nowrap">
            <p
              className={`font-semibold ${
                p.balanceToman > 0
                  ? 'text-[var(--tadbir-warning-fg)]'
                  : p.balanceToman < 0
                    ? 'text-[var(--tadbir-error-fg)]'
                    : 'text-[var(--tadbir-success-fg)]'
              }`}
            >
              {p.balanceToman === 0 ? 'تسویه' : formatToman(Math.abs(p.balanceToman))}
            </p>
            {p.balanceToman !== 0 && (
              <p className="text-[11px] text-[var(--tadbir-text-muted)]">
                {p.balanceToman > 0 ? 'بدهکار به ما' : 'بستانکار از ما'}
              </p>
            )}
          </div>
        ),
      },
      {
        id: 'actions',
        header: 'پروفایل',
        align: 'left',
        render: (p) => (
          <Link to={`/parties/${p.id}`} onClick={(e) => e.stopPropagation()}>
            <Button variant="subtle" size="sm" icon={<Eye className="w-3.5 h-3.5" />}>
              مشاهده پروفایل
            </Button>
          </Link>
        ),
      },
    ],
    [invoices, purchaseInvoices]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={TYPE_TITLE[typeFilter]}
        subtitle="دسترسی به پرونده کامل مشتریان، فروشگاه‌های همکار و تأمین‌کنندگان شامل تاریخچه خرید، مانده حساب و قیمت‌های توافقی."
        meta={<span>{formatPersianNumber(filtered.length)} طرف حساب</span>}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              loading={loading}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={handleRefresh}
            >
              بروزرسانی
            </Button>
            <Button
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() =>
                navigate(typeFilter === 'all' ? '/parties/new' : `/parties/new?type=${typeFilter}`)
              }
            >
              ثبت طرف حساب جدید
            </Button>
          </>
        }
      />

      <AdvancedDataTable
        data={filtered}
        columns={columns}
        getRowId={(p) => p.id}
        loading={loading}
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="جستجو با نام، کد، مسئول تماس یا شماره تلفن..."
        csvFilename="woodsy-parties.csv"
        onRowClick={(p) => navigate(`/parties/${p.id}`)}
        toolbarFilters={
          <div className="flex flex-wrap items-center gap-2">
            <AnimatedTabs
              layoutId="parties-type-tabs"
              size="sm"
              activeId={typeFilter}
              onChange={(v) => setTypeFilter(v as typeof typeFilter)}
              tabs={[
                { id: 'all', label: 'همه' },
                { id: 'retail_customer', label: 'مشتریان' },
                { id: 'partner_store', label: 'همکاران' },
                { id: 'supplier', label: 'تأمین‌کنندگان' },
              ]}
            />

            <div className="w-36">
              <CustomSelect
                size="sm"
                value={cityFilter}
                onChange={setCityFilter}
                ariaLabel="فیلتر شهر"
                options={[
                  { value: 'all', label: 'همه شهرها' },
                  ...cities.map((c) => ({ value: c, label: c })),
                ]}
              />
            </div>

            <div className="w-40">
              <CustomSelect
                size="sm"
                value={balanceFilter}
                onChange={(v) => setBalanceFilter(v as typeof balanceFilter)}
                ariaLabel="فیلتر مانده حساب"
                options={[
                  { value: 'all', label: 'همه مانده‌ها' },
                  { value: 'receivable', label: 'بدهکار به ما' },
                  { value: 'payable', label: 'بستانکار از ما' },
                  { value: 'zero', label: 'تسویه‌شده' },
                ]}
              />
            </div>
          </div>
        }
      />

      <QuickCreateCustomerModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        priceLists={priceLists}
        defaultChannel={typeFilter === 'retail_customer' ? 'retail' : 'wholesale'}
        onCreate={(payload) => {
          const party = quickCreateParty(payload);
          setCreateOpen(false);
          navigate(`/parties/${party.id}`);
        }}
      />
    </div>
  );
}
