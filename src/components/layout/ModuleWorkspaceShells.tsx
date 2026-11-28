import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BookOpen,
  Boxes,
  ClipboardCheck,
  FolderTree,
  Package,
  PackageCheck,
  ShieldAlert,
  Warehouse,
} from 'lucide-react';
import { AnimatedTabs } from '../ui/AnimatedTabs';

export type CatalogWorkspaceTab = 'products' | 'categories' | 'bundles' | 'catalogs' | 'quality';
export type InventoryWorkspaceTab = 'stocks' | 'warehouses' | 'reorder' | 'transfers' | 'quality';

const CATALOG_ROUTES: Record<CatalogWorkspaceTab, string> = {
  products: '/products',
  categories: '/categories',
  bundles: '/products/bundles',
  catalogs: '/products/catalogs',
  quality: '/products/quality-audit',
};

const INVENTORY_ROUTES: Record<InventoryWorkspaceTab, string> = {
  stocks: '/inventory',
  warehouses: '/inventory/warehouses',
  reorder: '/inventory/reorder',
  transfers: '/inventory/transfers',
  quality: '/inventory/quality',
};

export function CatalogWorkspaceShell({
  activeTab,
  children,
}: {
  activeTab: CatalogWorkspaceTab;
  children: React.ReactNode;
}) {
  const navigate = useNavigate();

  return (
    <div className="space-y-4">
      <div className="woodsy-card px-4 py-2.5 flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
        <AnimatedTabs
          layoutId="catalog-workspace-hub-tabs"
          size="sm"
          ariaLabel="زیربخش‌های محصولات و کاتالوگ"
          activeId={activeTab}
          onChange={(id) => navigate(CATALOG_ROUTES[id as CatalogWorkspaceTab])}
          tabs={[
            { id: 'products', label: 'فهرست محصولات', icon: <Package className="w-3.5 h-3.5" /> },
            { id: 'categories', label: 'دسته‌بندی‌ها', icon: <FolderTree className="w-3.5 h-3.5" /> },
            { id: 'bundles', label: 'بسته‌های محصول', icon: <Boxes className="w-3.5 h-3.5" /> },
            { id: 'catalogs', label: 'کاتالوگ همکاران', icon: <BookOpen className="w-3.5 h-3.5" /> },
            { id: 'quality', label: 'کیفیت و نسخه‌ها', icon: <ClipboardCheck className="w-3.5 h-3.5" /> },
          ]}
        />
      </div>
      {children}
    </div>
  );
}

export function InventoryWorkspaceShell({
  activeTab,
  children,
}: {
  activeTab: InventoryWorkspaceTab;
  children: React.ReactNode;
}) {
  const navigate = useNavigate();

  return (
    <div className="space-y-4">
      <div className="woodsy-card px-4 py-2.5 flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
        <AnimatedTabs
          layoutId="inventory-workspace-hub-tabs"
          size="sm"
          ariaLabel="زیربخش‌های انبار و موجودی"
          activeId={activeTab}
          onChange={(id) => navigate(INVENTORY_ROUTES[id as InventoryWorkspaceTab])}
          tabs={[
            { id: 'stocks', label: 'موجودی و کاردکس', icon: <Boxes className="w-3.5 h-3.5" /> },
            { id: 'warehouses', label: 'مدیریت انبارها', icon: <Warehouse className="w-3.5 h-3.5" /> },
            { id: 'reorder', label: 'نقطه سفارش (ROP)', icon: <PackageCheck className="w-3.5 h-3.5" /> },
            { id: 'transfers', label: 'انتقال انبار', icon: <ArrowLeftRight className="w-3.5 h-3.5" /> },
            { id: 'quality', label: 'قرنطینه و کیفیت', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
          ]}
        />
      </div>
      {children}
    </div>
  );
}
