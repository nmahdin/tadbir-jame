import { DEFAULT_CURRENCY_POLICY } from '../domain/formatters';

/**
 * Future Laravel Modular Monolith REST API contract.
 * Prototype operates via client-side mock services mirroring these resources.
 */
export const ADMIN_API_CONFIG = {
  baseUrl: 'https://woodsytoys.ir/api/v1/admin',
  currencyPolicy: DEFAULT_CURRENCY_POLICY,
  endpoints: {
    dashboard: '/dashboard/overview',
    products: '/catalog/products',
    categories: '/catalog/categories',
    priceLists: '/pricing/price-lists',
    productPricing: (productId: string) => `/pricing/products/${productId}`,
    warehouses: '/inventory/warehouses',
    warehouseStocks: '/inventory/stocks',
    stockMovements: '/inventory/movements',
    stockTransfers: '/inventory/transfers',
    parties: '/parties',
    salesInvoices: '/sales/invoices',
    issueInvoice: (invoiceId: string) => `/sales/invoices/${invoiceId}/issue`,
    recordInvoicePayment: (invoiceId: string) => `/sales/invoices/${invoiceId}/payments`,
    transactions: '/finance/transactions',
  },
} as const;
