import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminStoreProvider } from './services/store';
import { TadbirProvider } from './core/context/TadbirContext';
import { AppShell } from './components/layout/AppShell';
import {
  CatalogWorkspaceShell,
  InventoryWorkspaceShell,
} from './components/layout/ModuleWorkspaceShells';

const OceanComponentReferencePage = import.meta.env.DEV
  ? React.lazy(() => import('./dev/OceanComponentReferencePage'))
  : null;

// Original Woodsy Toys Pages
import { DashboardPage } from './features/dashboard/DashboardPage';
import { InvoiceCreatePage } from './features/invoices/InvoiceCreatePage';
import { InvoiceDetailPage } from './features/invoices/InvoiceDetailPage';
import { SalesDocumentsHubPage } from './features/sales/SalesDocumentsHubPage';
import { B2BWholesaleHubPage } from './features/sales/B2BWholesaleHubPage';
import { ProductsPage } from './features/products/ProductsPage';
import { ProductDetailPage } from './features/products/ProductDetailPage';
import { ProductEditorPage } from './features/products/ProductEditorPage';
import { CategoriesPage } from './features/products/CategoriesPage';
import { CategoryDetailPage } from './features/products/CategoryDetailPage';
import { ProductBundlesPage } from './features/products/ProductBundlesPage';
import { PartnerCatalogsPage } from './features/products/PartnerCatalogsPage';
import { CatalogQualityPage } from './features/products/CatalogQualityPage';
import { PricingPage } from './features/pricing/PricingPage';
import { InventoryPage } from './features/inventory/InventoryPage';
import { WarehousesPage } from './features/inventory/WarehousesPage';
import { ReorderPlannerPage } from './features/inventory/ReorderPlannerPage';
import { QualityDamagePage } from './features/inventory/QualityDamagePage';
import { PurchaseCreatePage } from './features/purchasing/PurchaseCreatePage';
import { PurchaseDetailPage } from './features/purchasing/PurchaseDetailPage';
import { SupplierComparePage } from './features/purchasing/SupplierComparePage';
import {
  PurchasingPage,
  ReportsPage,
} from './features/operations/SecondaryModulesPage';
import { PayrollAndHrPage } from './features/finance/PayrollAndHrPage';
import { DueCalendarPage } from './features/finance/DueCalendarPage';
import { PartiesPage } from './features/parties/PartiesPage';
import { PartyDetailPage } from './features/parties/PartyDetailPage';
import { PartyEditorPage } from './features/parties/PartyEditorPage';
import { CmsManagementPage } from './features/cms/CmsManagementPage';
import { CmsPageEditorPage } from './features/cms/CmsPageEditorPage';
import { CmsArticleEditorPage } from './features/cms/CmsArticleEditorPage';
import { ContentStudioPage } from './features/cms/ContentStudioPage';
import { MediaLibraryPage } from './features/media/MediaLibraryPage';
import { AdvancedSalesReportPage } from './features/reports/AdvancedSalesReportPage';
import { ProfitabilityAnalyticsPage } from './features/reports/ProfitabilityAnalyticsPage';
import { WhatIfSimulatorPage } from './features/reports/WhatIfSimulatorPage';
import { OperationsCenterPage } from './features/operations/OperationsCenterPage';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { UsersListPage } from './features/users/UsersListPage';
import { UserDetailPage } from './features/users/UserDetailPage';
import { RolesPermissionsPage } from './features/settings/RolesPermissionsPage';
import { BugReportsPage } from './features/settings/BugReportsPage';
import { SettingsPage } from './features/settings/SettingsPage';

// Integrated Core Platform Features (Workspace Home, Account & Workspace Center, Personal Account, Organizations, Workspaces, Billing, Core Services, Platform Admin)
import { WorkspaceHomePage } from './modules/hub/WorkspaceHomePage';
import { WorkspaceHubPage } from './modules/hub/WorkspaceHubPage';
import { PersonalDashboardPage } from './modules/personal/PersonalDashboardPage';
import { AccountSettingsPage } from './modules/personal/AccountSettingsPage';
import { WorkspacesListPage } from './modules/workspaces/WorkspacesListPage';
import {
  WorkspaceDetailPage,
  WorkspaceModuleBoundaryPage,
} from './modules/workspaces/WorkspaceDetailPage';
import { OrganizationsListPage } from './modules/organizations/OrganizationsListPage';
import { OrganizationOverviewPage } from './modules/organizations/OrganizationOverviewPage';
import { OrganizationMembersPage } from './modules/organizations/OrganizationMembersPage';
import {
  InvitationAcceptPage,
  OrganizationInvitationsPage,
} from './modules/organizations/OrganizationInvitationsPage';
import { OrganizationRolesPage } from './modules/organizations/OrganizationRolesPage';
import { OrganizationSettingsPage } from './modules/organizations/OrganizationSettingsPage';
import { OrganizationWorkspacesPage } from './modules/organizations/OrganizationWorkspacesPage';
import { BillingOverviewPage } from './modules/billing/BillingOverviewPage';
import { PlanCatalogPage } from './modules/billing/PlanCatalogPage';
import { QuoteOrderCheckoutPage } from './modules/billing/QuoteOrderCheckoutPage';
import { FinancialHistoryPage } from './modules/billing/FinancialHistoryPage';
import {
  ActionInboxPage,
  SystemMessagesPage,
  UserSupportPage,
} from './modules/core-services/CoreServicesPages';
import { PlatformOverviewPage } from './modules/platform/PlatformOverviewPage';
import {
  PlatformOrganizationsPage,
  PlatformUsersPage,
} from './modules/platform/PlatformTenantsPages';
import { PlatformUserDetailPage } from './modules/platform/PlatformUserDetailPage';
import {
  PlatformCmsContentEditorPage,
  PlatformCmsHubPage,
  PlatformCmsPageEditorPage,
} from './modules/platform/PlatformCmsPages';
import {
  PlatformModuleEditorPage,
  PlatformModulesHubPage,
} from './modules/platform/PlatformModulesPages';
import { PlatformOrganizationDetailPage } from './modules/platform/PlatformOrganizationDetailPage';
import {
  PlatformBillingOpsPage,
  PlatformPlansPage,
  PlatformTaxPromotionsPage,
} from './modules/platform/PlatformBillingPages';
import {
  PlatformPlanDetailPage,
  PlatformPlanEditorPage,
} from './modules/platform/PlatformPlanPages';
import {
  PlatformMessagesPage,
  PlatformOperationsPage,
  PlatformSecurityPage,
  PlatformSupportPage,
} from './modules/platform/PlatformCoreOpsPages';
import { PlatformTicketDetailPage } from './modules/platform/PlatformTicketDetailPage';
import { PlatformSettingsPage } from './modules/platform/PlatformSettingsPage';
import { EngagementProvider } from './modules/engagement/EngagementContext';
import { FormsModulePage } from './modules/engagement/pages/FormsModulePage';
import { FormStudioPage } from './modules/engagement/pages/FormStudioPage';
import { RegistrationsModulePage } from './modules/engagement/pages/RegistrationsModulePage';
import { SurveysModulePage } from './modules/engagement/pages/SurveysModulePage';
import { EventsModulePage } from './modules/engagement/pages/EventsModulePage';
import { CompetitionsModulePage } from './modules/engagement/pages/CompetitionsModulePage';
import { ChallengesModulePage } from './modules/engagement/pages/ChallengesModulePage';
import { CampaignsModulePage } from './modules/engagement/pages/CampaignsModulePage';
import { CrmModulePage } from './modules/crm/pages/CrmModulePage';
import { HrmModulePage } from './modules/hrm/pages/HrmModulePage';
import { EmployeeEditorPage } from './modules/hrm/pages/EmployeeEditorPage';
import { EmployeeDetailPage } from './modules/hrm/pages/EmployeeDetailPage';
import {
  HrmContractEditorPage,
  HrmPerformanceReviewEditorPage,
  HrmRecruitmentJobEditorPage,
} from './modules/hrm/pages/HrmRichFormPages';
import { WorkflowsModulePage } from './modules/workflows/pages/WorkflowsModulePage';
import { WorkflowDesignerPage } from './modules/workflows/pages/WorkflowDesignerPage';
import { WorkflowInstanceDetailPage } from './modules/workflows/pages/WorkflowInstanceDetailPage';
import { FinanceOverviewPage } from './modules/finance/pages/FinanceOverviewPage';
import { FinanceAccountingPage } from './modules/finance/pages/FinanceAccountingPage';
import { JournalEditorPage } from './modules/finance/pages/JournalEditorPage';
import { FinanceReceivablesPage } from './modules/finance/pages/FinanceReceivablesPage';
import { FinancePayablesPage } from './modules/finance/pages/FinancePayablesPage';
import { FinanceInvoiceEditorPage } from './modules/finance/pages/FinanceInvoiceEditorPage';
import { FinanceTreasuryPage } from './modules/finance/pages/FinanceTreasuryPage';
import { FinanceAccountDetailPage } from './modules/finance/pages/FinanceAccountDetailPage';
import { FinanceIncomeExpensesPage } from './modules/finance/pages/FinanceIncomeExpensesPage';
import { FinanceBudgetsPage } from './modules/finance/pages/FinanceBudgetsPage';
import { FinanceReportsPage } from './modules/finance/pages/FinanceReportsPage';
import { FinanceAdminPage } from './modules/finance/pages/FinanceAdminPage';
import {
  ProjectsDirectoryPage,
  ProjectsPlanningHubPage,
  ProjectsPortfolioOverviewPage,
  ProjectsResourcesPage,
} from './modules/projects/pages/ProjectsPortfolioAndPlanningPages';
import {
  ProjectsAdminPage,
  ProjectsFinancialControlPage,
  ProjectsReportsPage,
  ProjectsRisksAndChangesPage,
} from './modules/projects/pages/ProjectsGovernanceReportsAdminPages';
import { ProjectDetail360Page } from './modules/projects/pages/ProjectDetail360Page';
import { TasksMasterHubPage } from './modules/projects/pages/TasksMasterHubPage';
import {
  CalendarAdminPage,
  CalendarAnalyticsPage,
  CalendarOverviewPage,
  MyCalendarsPage,
  ResourcesBookingPage,
  TeamPlanningPage,
} from './modules/calendar-meetings/pages/CalendarPages';
import {
  DecisionsAndActionsPage,
  MeetingsAdminPage,
  MeetingsDirectoryPage,
  MeetingsOverviewPage,
  MeetingsReportsPage,
} from './modules/calendar-meetings/pages/MeetingsPages';
import { MeetingDetail360Page } from './modules/calendar-meetings/pages/MeetingDetail360Page';
import {
  GoalsAdminPage,
  GoalsExecutionReviewsPage,
  GoalsOverviewPage,
  GoalsPlanningPage,
  GoalsReportsPage,
  OkrManagementPage,
} from './modules/goals-habits/pages/GoalsPages';
import { GoalDetail360Page } from './modules/goals-habits/pages/GoalDetail360Page';
import {
  HabitsAdminPage,
  HabitsDirectoryPage,
  HabitsOverviewPage,
  HabitsProgramsSharingPage,
  HabitsReportsPage,
  HabitsTrackingPage,
} from './modules/goals-habits/pages/HabitsPages';
import {
  ChatChannelsAdminPage,
  ChatReportsAdminPage,
  ChatSearchSavedPage,
  ChatWorkspacePage,
} from './modules/chat-ops/pages/ChatPages';
import {
  OperationalIntakeEscalationPage,
  OperationalRecordsDashboardPage,
  OperationalRegistriesSchemaPage,
  OperationalReportsAdminPage,
} from './modules/chat-ops/pages/OperationalRecordsPages';
import { OperationalRecordDetailPage } from './modules/chat-ops/pages/OperationalRecordDetailPage';
import { WorkspaceModuleGuard } from './modules/platform-core/components/WorkspaceModuleGuard';
import { PlatformShellGuard } from './modules/platform-core/components/PlatformShellGuard';
import {
  NotesNotebooksDiscoveryPage,
  NotesTemplatesReportsPage,
  NotesWorkspacePage,
} from './modules/knowledge-ops/pages/NotesPages';
import {
  DamLibraryPage,
  DamOrganizeGovernancePage,
  DamUsageReportsPage,
} from './modules/knowledge-ops/pages/DamPages';
import {
  ContentCalendarPublicationsReportsPage,
  ContentDashboardPage,
  ContentIdeasWorkflowPage,
} from './modules/knowledge-ops/pages/ContentPages';
import { ProcurementWorkspacePage } from './modules/platform-core/pages/ProcurementPage';
import { PlatformIntegrityConsolePage } from './modules/platform-core/pages/PlatformIntegrityConsolePage';
import { ProgramHubDirectoryPage } from './modules/programs/ProgramHubDirectoryPage';
import { ProgramHubWorkspacePage } from './modules/programs/ProgramHubWorkspacePage';

export default function App() {
  return (
    <AdminStoreProvider>
      <TadbirProvider>
        <EngagementProvider>
          <BrowserRouter>
            <AppShell>
              <Routes>
              {/* Account & Workspace Center (/) + Daily-Work Workspace Home (/dashboard) */}
              <Route path="/" element={<WorkspaceHubPage />} />
              <Route path="/dashboard" element={<WorkspaceHomePage />} />
              <Route path="/store-overview" element={<DashboardPage />} />

              {/* Sales & B2B Wholesale */}
              <Route path="/sales/invoices/new" element={<InvoiceCreatePage />} />
              <Route path="/sales/invoices/:id/edit" element={<InvoiceCreatePage />} />
              <Route path="/sales/invoices/:id" element={<InvoiceDetailPage />} />
              <Route
                path="/sales/invoices"
                element={<SalesDocumentsHubPage activeTab="invoices" />}
              />
              <Route
                path="/sales/orders"
                element={<SalesDocumentsHubPage activeTab="invoices" />}
              />
              <Route
                path="/sales/wholesale"
                element={<SalesDocumentsHubPage activeTab="invoices" filterChannel="wholesale" />}
              />
              <Route
                path="/sales/proformas"
                element={<SalesDocumentsHubPage activeTab="proformas" />}
              />
              <Route
                path="/sales/returns"
                element={<SalesDocumentsHubPage activeTab="returns" />}
              />
              <Route
                path="/sales/b2b-pipeline"
                element={<B2BWholesaleHubPage activeTab="pipeline" />}
              />
              <Route
                path="/sales/b2b-portal"
                element={<B2BWholesaleHubPage activeTab="portal" />}
              />
              <Route
                path="/sales/restock-reminders"
                element={<B2BWholesaleHubPage activeTab="restock" />}
              />
              <Route
                path="/sales/consignment"
                element={<B2BWholesaleHubPage activeTab="consignment" />}
              />

              {/* Catalog, Products & Pricing */}
              <Route
                path="/products"
                element={
                  <CatalogWorkspaceShell activeTab="products">
                    <ProductsPage />
                  </CatalogWorkspaceShell>
                }
              />
              <Route path="/products/new" element={<ProductEditorPage />} />
              <Route
                path="/products/bundles"
                element={
                  <CatalogWorkspaceShell activeTab="bundles">
                    <ProductBundlesPage />
                  </CatalogWorkspaceShell>
                }
              />
              <Route
                path="/products/catalogs"
                element={
                  <CatalogWorkspaceShell activeTab="catalogs">
                    <PartnerCatalogsPage />
                  </CatalogWorkspaceShell>
                }
              />
              <Route
                path="/products/quality-audit"
                element={
                  <CatalogWorkspaceShell activeTab="quality">
                    <CatalogQualityPage defaultTab="audit" />
                  </CatalogWorkspaceShell>
                }
              />
              <Route
                path="/products/revisions"
                element={
                  <CatalogWorkspaceShell activeTab="quality">
                    <CatalogQualityPage defaultTab="revisions" />
                  </CatalogWorkspaceShell>
                }
              />
              <Route path="/products/:id/edit" element={<ProductEditorPage />} />
              <Route path="/products/:id" element={<ProductDetailPage />} />
              <Route
                path="/categories"
                element={
                  <CatalogWorkspaceShell activeTab="categories">
                    <CategoriesPage />
                  </CatalogWorkspaceShell>
                }
              />
              <Route path="/categories/:id" element={<CategoryDetailPage />} />
              <Route path="/pricing" element={<PricingPage />} />

              {/* Inventory & Warehouses */}
              <Route
                path="/inventory"
                element={
                  <InventoryWorkspaceShell activeTab="stocks">
                    <InventoryPage defaultTab="stocks" />
                  </InventoryWorkspaceShell>
                }
              />
              <Route
                path="/inventory/warehouses"
                element={
                  <InventoryWorkspaceShell activeTab="warehouses">
                    <WarehousesPage />
                  </InventoryWorkspaceShell>
                }
              />
              <Route
                path="/inventory/reorder"
                element={
                  <InventoryWorkspaceShell activeTab="reorder">
                    <ReorderPlannerPage />
                  </InventoryWorkspaceShell>
                }
              />
              <Route
                path="/inventory/transfers"
                element={
                  <InventoryWorkspaceShell activeTab="transfers">
                    <InventoryPage defaultTab="transfers" />
                  </InventoryWorkspaceShell>
                }
              />
              <Route
                path="/inventory/quality"
                element={
                  <InventoryWorkspaceShell activeTab="quality">
                    <QualityDamagePage />
                  </InventoryWorkspaceShell>
                }
              />

              {/* Purchasing & Suppliers */}
              <Route path="/purchasing/new" element={<PurchaseCreatePage />} />
              <Route path="/purchasing/orders" element={<PurchasingPage mode="orders" />} />
              <Route path="/purchasing/invoices" element={<PurchasingPage mode="invoices" />} />
              <Route path="/purchasing/invoices/:id" element={<PurchaseDetailPage />} />
              <Route
                path="/purchasing/suppliers"
                element={<PartiesPage defaultFilter="supplier" />}
              />
              <Route path="/purchasing/suppliers-compare" element={<SupplierComparePage />} />

              {/* Unified Workspace Financial Management System (Groups A–I) */}
              <Route path="/finance" element={<WorkspaceModuleGuard moduleKey="finance"><FinanceOverviewPage /></WorkspaceModuleGuard>} />
              <Route path="/finance/accounting" element={<WorkspaceModuleGuard moduleKey="finance"><FinanceAccountingPage /></WorkspaceModuleGuard>} />
              <Route path="/finance/journals/new" element={<WorkspaceModuleGuard moduleKey="finance"><JournalEditorPage /></WorkspaceModuleGuard>} />
              <Route path="/finance/journals/:journalId/edit" element={<WorkspaceModuleGuard moduleKey="finance"><JournalEditorPage /></WorkspaceModuleGuard>} />
              <Route path="/finance/receivables" element={<WorkspaceModuleGuard moduleKey="finance"><FinanceReceivablesPage /></WorkspaceModuleGuard>} />
              <Route
                path="/finance/receivables/invoices/new"
                element={<WorkspaceModuleGuard moduleKey="finance"><FinanceInvoiceEditorPage mode="sales" /></WorkspaceModuleGuard>}
              />
              <Route path="/finance/payables" element={<WorkspaceModuleGuard moduleKey="finance"><FinancePayablesPage /></WorkspaceModuleGuard>} />
              <Route
                path="/finance/payables/invoices/new"
                element={<WorkspaceModuleGuard moduleKey="finance"><FinanceInvoiceEditorPage mode="purchase" /></WorkspaceModuleGuard>}
              />
              <Route path="/finance/treasury" element={<WorkspaceModuleGuard moduleKey="finance"><FinanceTreasuryPage /></WorkspaceModuleGuard>} />
              <Route path="/finance/accounts/:id" element={<WorkspaceModuleGuard moduleKey="finance"><FinanceAccountDetailPage /></WorkspaceModuleGuard>} />
              <Route path="/finance/income-expenses" element={<WorkspaceModuleGuard moduleKey="finance"><FinanceIncomeExpensesPage /></WorkspaceModuleGuard>} />
              <Route path="/finance/budgets" element={<WorkspaceModuleGuard moduleKey="finance"><FinanceBudgetsPage /></WorkspaceModuleGuard>} />
              <Route path="/finance/reports" element={<WorkspaceModuleGuard moduleKey="finance"><FinanceReportsPage /></WorkspaceModuleGuard>} />
              <Route path="/finance/admin" element={<WorkspaceModuleGuard moduleKey="finance"><FinanceAdminPage /></WorkspaceModuleGuard>} />

              {/* Consolidated Legacy /finance/* Routes (Preserved URL Compatibility) */}
              <Route
                path="/finance/transactions"
                element={<WorkspaceModuleGuard moduleKey="finance"><FinanceTreasuryPage initialTab="transactions" /></WorkspaceModuleGuard>}
              />
              <Route path="/finance/receipts" element={<WorkspaceModuleGuard moduleKey="finance"><FinanceReceivablesPage /></WorkspaceModuleGuard>} />
              <Route path="/finance/payments" element={<WorkspaceModuleGuard moduleKey="finance"><FinancePayablesPage /></WorkspaceModuleGuard>} />
              <Route
                path="/finance/expenses"
                element={<WorkspaceModuleGuard moduleKey="finance"><FinanceIncomeExpensesPage initialTab="expenses" /></WorkspaceModuleGuard>}
              />
              <Route
                path="/finance/accounts"
                element={<WorkspaceModuleGuard moduleKey="finance"><FinanceTreasuryPage initialTab="accounts" /></WorkspaceModuleGuard>}
              />
              <Route
                path="/finance/cost-centers"
                element={<WorkspaceModuleGuard moduleKey="finance"><FinanceBudgetsPage initialTab="cost_centers" /></WorkspaceModuleGuard>}
              />
              <Route path="/finance/payroll" element={<WorkspaceModuleGuard moduleKey="finance"><PayrollAndHrPage defaultTab="payroll" /></WorkspaceModuleGuard>} />
              <Route
                path="/finance/due-calendar"
                element={<WorkspaceModuleGuard moduleKey="finance"><DueCalendarPage defaultTab="calendar" /></WorkspaceModuleGuard>}
              />
              <Route
                path="/finance/cashflow"
                element={<WorkspaceModuleGuard moduleKey="finance"><DueCalendarPage defaultTab="forecast" /></WorkspaceModuleGuard>}
              />

              {/* Parties */}
              <Route path="/parties" element={<PartiesPage defaultFilter="all" />} />
              <Route
                path="/parties/customers"
                element={<PartiesPage defaultFilter="retail_customer" />}
              />
              <Route
                path="/parties/partners"
                element={<PartiesPage defaultFilter="partner_store" />}
              />
              <Route path="/parties/suppliers" element={<PartiesPage defaultFilter="supplier" />} />
              <Route path="/parties/new" element={<PartyEditorPage />} />
              <Route path="/parties/:id/edit" element={<PartyEditorPage />} />
              <Route path="/parties/:id" element={<PartyDetailPage />} />

              {/* CMS & Media */}
              <Route path="/cms" element={<CmsManagementPage defaultTab="pages" />} />
              <Route path="/cms/content-studio" element={<ContentStudioPage />} />
              <Route path="/cms/pages/new" element={<CmsPageEditorPage />} />
              <Route path="/cms/pages/:id/edit" element={<CmsPageEditorPage />} />
              <Route path="/cms/banners" element={<CmsManagementPage defaultTab="banners" />} />
              <Route path="/cms/menus" element={<CmsManagementPage defaultTab="menus" />} />
              <Route path="/cms/articles" element={<CmsManagementPage defaultTab="articles" />} />
              <Route path="/cms/articles/new" element={<CmsArticleEditorPage />} />
              <Route path="/cms/articles/:id/edit" element={<CmsArticleEditorPage />} />
              <Route path="/media" element={<MediaLibraryPage />} />

              {/* Reports & BI */}
              <Route path="/reports/sales" element={<AdvancedSalesReportPage />} />
              <Route
                path="/reports/profitability"
                element={<ProfitabilityAnalyticsPage defaultTab="profitability" />}
              />
              <Route
                path="/reports/basket"
                element={<ProfitabilityAnalyticsPage defaultTab="basket" />}
              />
              <Route path="/reports/simulator" element={<WhatIfSimulatorPage />} />
              <Route path="/reports/inventory" element={<ReportsPage section="inventory" />} />
              <Route path="/reports/finance" element={<ReportsPage section="finance" />} />

              {/* Operations, Notifications & Settings */}
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route
                path="/operations/anomalies"
                element={<OperationsCenterPage defaultTab="anomalies" />}
              />
              <Route
                path="/operations/tasks"
                element={<OperationsCenterPage defaultTab="tasks" />}
              />
              <Route
                path="/operations/productivity"
                element={<PayrollAndHrPage defaultTab="productivity" />}
              />
              <Route
                path="/operations/automation"
                element={<OperationsCenterPage defaultTab="automation" />}
              />
              <Route path="/settings/staff" element={<UsersListPage />} />
              <Route path="/settings/staff/:id" element={<UserDetailPage />} />
              <Route path="/settings/roles" element={<RolesPermissionsPage />} />
              <Route path="/settings/bug-reports" element={<BugReportsPage />} />
              <Route path="/settings/business" element={<SettingsPage section="business" />} />

              {/* Integrated Personal Account, Workspaces & 22-Module Lifecycle */}
              <Route path="/personal" element={<PersonalDashboardPage />} />
              <Route path="/account/settings" element={<AccountSettingsPage />} />
              <Route path="/workspaces" element={<WorkspacesListPage />} />
              <Route path="/workspaces/:workspaceId" element={<WorkspaceDetailPage />} />
              <Route
                path="/workspaces/:workspaceId/modules/:moduleSlug"
                element={<WorkspaceModuleBoundaryPage />}
              />

              {/* Integrated Organization Management */}
              <Route path="/organizations" element={<OrganizationsListPage />} />
              <Route path="/organizations/:organizationId" element={<OrganizationOverviewPage />} />
              <Route
                path="/organizations/:organizationId/members"
                element={<OrganizationMembersPage />}
              />
              <Route
                path="/organizations/:organizationId/invitations"
                element={<OrganizationInvitationsPage />}
              />
              <Route
                path="/organizations/:organizationId/roles"
                element={<OrganizationRolesPage />}
              />
              <Route
                path="/organizations/:organizationId/workspaces"
                element={<OrganizationWorkspacesPage />}
              />
              <Route
                path="/organizations/:organizationId/settings"
                element={<OrganizationSettingsPage />}
              />
              <Route
                path="/organizations/:organizationId/billing"
                element={<BillingOverviewPage ownerScope="organization" />}
              />
              <Route
                path="/organizations/:organizationId/billing/plans"
                element={<PlanCatalogPage ownerScope="organization" />}
              />
              <Route
                path="/organizations/:organizationId/billing/checkout"
                element={<QuoteOrderCheckoutPage ownerScope="organization" />}
              />
              <Route
                path="/organizations/:organizationId/billing/history"
                element={<FinancialHistoryPage ownerScope="organization" />}
              />
              <Route path="/invitations/:token" element={<InvitationAcceptPage />} />

              {/* Integrated Subscriptions, Commercial Checkout & Core Services */}
              <Route path="/billing" element={<BillingOverviewPage ownerScope="personal" />} />
              <Route path="/billing/plans" element={<PlanCatalogPage ownerScope="personal" />} />
              <Route
                path="/billing/checkout"
                element={<QuoteOrderCheckoutPage ownerScope="personal" />}
              />
              <Route
                path="/billing/history"
                element={<FinancialHistoryPage ownerScope="personal" />}
              />
              <Route path="/inbox" element={<ActionInboxPage />} />
              <Route path="/messages" element={<SystemMessagesPage />} />
              <Route path="/support" element={<UserSupportPage />} />

              {/* Integrated Platform Management */}
              <Route path="/platform" element={<PlatformShellGuard requiredPermission="platform.overview.view"><PlatformOverviewPage /></PlatformShellGuard>} />
              <Route path="/platform/users" element={<PlatformShellGuard requiredPermission="platform.users.view"><PlatformUsersPage /></PlatformShellGuard>} />
              <Route path="/platform/users/:userId" element={<PlatformShellGuard requiredPermission="platform.users.view"><PlatformUserDetailPage /></PlatformShellGuard>} />
              <Route path="/platform/organizations" element={<PlatformShellGuard requiredPermission="platform.organizations.view"><PlatformOrganizationsPage /></PlatformShellGuard>} />
              <Route path="/platform/organizations/:orgId" element={<PlatformShellGuard requiredPermission="platform.organizations.view"><PlatformOrganizationDetailPage /></PlatformShellGuard>} />
              <Route path="/platform/plans" element={<PlatformShellGuard requiredPermission="platform.billing.view"><PlatformPlansPage /></PlatformShellGuard>} />
              <Route path="/platform/plans/new" element={<PlatformShellGuard requiredPermission="platform.billing.manage"><PlatformPlanEditorPage /></PlatformShellGuard>} />
              <Route path="/platform/plans/:planId/edit" element={<PlatformShellGuard requiredPermission="platform.billing.manage"><PlatformPlanEditorPage /></PlatformShellGuard>} />
              <Route path="/platform/plans/:planId" element={<PlatformShellGuard requiredPermission="platform.billing.view"><PlatformPlanDetailPage /></PlatformShellGuard>} />
              <Route path="/platform/tax-promotions" element={<PlatformShellGuard requiredPermission="platform.billing.view"><PlatformTaxPromotionsPage /></PlatformShellGuard>} />
              <Route path="/platform/billing" element={<PlatformShellGuard requiredPermission="platform.billing.view"><PlatformBillingOpsPage /></PlatformShellGuard>} />
              <Route path="/platform/messages" element={<PlatformShellGuard requiredPermission="platform.messages.manage"><PlatformMessagesPage /></PlatformShellGuard>} />
              <Route path="/platform/support" element={<PlatformShellGuard requiredPermission="platform.support.manage"><PlatformSupportPage /></PlatformShellGuard>} />
              <Route path="/platform/support/:ticketId" element={<PlatformShellGuard requiredPermission="platform.support.manage"><PlatformTicketDetailPage /></PlatformShellGuard>} />
              <Route path="/platform/security" element={<PlatformShellGuard requiredPermission="platform.security.view"><PlatformSecurityPage /></PlatformShellGuard>} />
              <Route path="/platform/operations" element={<PlatformShellGuard requiredPermission="platform.operations.view"><PlatformOperationsPage /></PlatformShellGuard>} />
              <Route path="/platform/integrity" element={<PlatformShellGuard requiredPermission="platform.operations.view"><PlatformIntegrityConsolePage /></PlatformShellGuard>} />
              <Route path="/platform/cms" element={<PlatformShellGuard requiredPermission="platform.overview.view"><PlatformCmsHubPage /></PlatformShellGuard>} />
              <Route path="/platform/cms/pages/new" element={<PlatformShellGuard requiredPermission="platform.overview.view"><PlatformCmsPageEditorPage mode="create" /></PlatformShellGuard>} />
              <Route path="/platform/cms/pages/:pageId/edit" element={<PlatformShellGuard requiredPermission="platform.overview.view"><PlatformCmsPageEditorPage mode="edit" /></PlatformShellGuard>} />
              <Route path="/platform/cms/contents/new" element={<PlatformShellGuard requiredPermission="platform.overview.view"><PlatformCmsContentEditorPage mode="create" /></PlatformShellGuard>} />
              <Route path="/platform/cms/contents/:contentId/edit" element={<PlatformShellGuard requiredPermission="platform.overview.view"><PlatformCmsContentEditorPage mode="edit" /></PlatformShellGuard>} />
              <Route path="/platform/modules" element={<PlatformShellGuard requiredPermission="platform.overview.view"><PlatformModulesHubPage /></PlatformShellGuard>} />
              <Route path="/platform/modules/:moduleKey/edit" element={<PlatformShellGuard requiredPermission="platform.overview.view"><PlatformModuleEditorPage /></PlatformShellGuard>} />
              <Route path="/platform/settings" element={<PlatformShellGuard requiredPermission="platform.overview.view"><PlatformSettingsPage /></PlatformShellGuard>} />

              {/* Engagement Modules: Forms, Registrations, Surveys, Events, Competitions, Challenges & Campaigns */}
              <Route path="/forms" element={<WorkspaceModuleGuard moduleKey="forms"><FormsModulePage /></WorkspaceModuleGuard>} />
              <Route path="/forms/:formId/studio" element={<WorkspaceModuleGuard moduleKey="forms"><FormStudioPage /></WorkspaceModuleGuard>} />
              <Route path="/registrations" element={<WorkspaceModuleGuard moduleKey="forms"><RegistrationsModulePage /></WorkspaceModuleGuard>} />
              <Route path="/surveys" element={<WorkspaceModuleGuard moduleKey="surveys"><SurveysModulePage /></WorkspaceModuleGuard>} />
              <Route path="/events" element={<WorkspaceModuleGuard moduleKey="events"><EventsModulePage /></WorkspaceModuleGuard>} />
              <Route path="/programs" element={<ProgramHubDirectoryPage />} />
              <Route path="/programs/:programId" element={<ProgramHubWorkspacePage />} />
              <Route path="/programs/:programId/:section" element={<ProgramHubWorkspacePage />} />
              <Route path="/competitions" element={<WorkspaceModuleGuard moduleKey="competitions"><CompetitionsModulePage /></WorkspaceModuleGuard>} />
              <Route path="/challenges" element={<WorkspaceModuleGuard moduleKey="challenges"><ChallengesModulePage /></WorkspaceModuleGuard>} />
              <Route path="/campaigns" element={<WorkspaceModuleGuard moduleKey="campaigns"><CampaignsModulePage /></WorkspaceModuleGuard>} />
              <Route path="/crm" element={<WorkspaceModuleGuard moduleKey="crm"><CrmModulePage section="overview" /></WorkspaceModuleGuard>} />
              <Route path="/crm/customers" element={<WorkspaceModuleGuard moduleKey="crm"><CrmModulePage section="customers" /></WorkspaceModuleGuard>} />
              <Route path="/crm/leads" element={<WorkspaceModuleGuard moduleKey="crm"><CrmModulePage section="leads" /></WorkspaceModuleGuard>} />
              <Route path="/crm/opportunities" element={<WorkspaceModuleGuard moduleKey="crm"><CrmModulePage section="opportunities" /></WorkspaceModuleGuard>} />
              <Route path="/crm/proposals" element={<WorkspaceModuleGuard moduleKey="crm"><CrmModulePage section="proposals" /></WorkspaceModuleGuard>} />
              <Route path="/crm/activities" element={<WorkspaceModuleGuard moduleKey="crm"><CrmModulePage section="activities" /></WorkspaceModuleGuard>} />
              <Route path="/crm/marketing" element={<WorkspaceModuleGuard moduleKey="crm"><CrmModulePage section="marketing" /></WorkspaceModuleGuard>} />
              <Route path="/crm/service-cases" element={<WorkspaceModuleGuard moduleKey="crm"><CrmModulePage section="service-cases" /></WorkspaceModuleGuard>} />
              <Route path="/crm/reports" element={<WorkspaceModuleGuard moduleKey="crm"><CrmModulePage section="reports" /></WorkspaceModuleGuard>} />
              <Route path="/crm/admin" element={<WorkspaceModuleGuard moduleKey="crm"><CrmModulePage section="admin" /></WorkspaceModuleGuard>} />
              <Route path="/hrm" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmModulePage section="overview" /></WorkspaceModuleGuard>} />
              <Route path="/hrm/employees" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmModulePage section="employees" /></WorkspaceModuleGuard>} />
              <Route path="/hrm/employees/new" element={<WorkspaceModuleGuard moduleKey="hrm"><EmployeeEditorPage /></WorkspaceModuleGuard>} />
              <Route path="/hrm/employees/:employeeId" element={<WorkspaceModuleGuard moduleKey="hrm"><EmployeeDetailPage /></WorkspaceModuleGuard>} />
              <Route path="/hrm/employees/:employeeId/edit" element={<WorkspaceModuleGuard moduleKey="hrm"><EmployeeEditorPage /></WorkspaceModuleGuard>} />
              <Route path="/hrm/organization" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmModulePage section="organization" /></WorkspaceModuleGuard>} />
              <Route path="/hrm/recruitment" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmModulePage section="recruitment" /></WorkspaceModuleGuard>} />
              <Route path="/hrm/recruitment/new" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmRecruitmentJobEditorPage /></WorkspaceModuleGuard>} />
              <Route path="/hrm/recruitment/:jobId/edit" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmRecruitmentJobEditorPage /></WorkspaceModuleGuard>} />
              <Route path="/hrm/lifecycle" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmModulePage section="lifecycle" /></WorkspaceModuleGuard>} />
              <Route path="/hrm/contracts" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmModulePage section="contracts" /></WorkspaceModuleGuard>} />
              <Route path="/hrm/contracts/new" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmContractEditorPage /></WorkspaceModuleGuard>} />
              <Route path="/hrm/contracts/:contractId/edit" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmContractEditorPage /></WorkspaceModuleGuard>} />
              <Route path="/hrm/attendance" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmModulePage section="attendance" /></WorkspaceModuleGuard>} />
              <Route path="/hrm/leave" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmModulePage section="leave" /></WorkspaceModuleGuard>} />
              <Route path="/hrm/performance" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmModulePage section="performance" /></WorkspaceModuleGuard>} />
              <Route path="/hrm/performance/new" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmPerformanceReviewEditorPage /></WorkspaceModuleGuard>} />
              <Route path="/hrm/performance/:reviewId/edit" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmPerformanceReviewEditorPage /></WorkspaceModuleGuard>} />
              <Route path="/hrm/training" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmModulePage section="training" /></WorkspaceModuleGuard>} />
              <Route path="/hrm/self-service" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmModulePage section="self-service" /></WorkspaceModuleGuard>} />
              <Route path="/hrm/reports" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmModulePage section="reports" /></WorkspaceModuleGuard>} />
              <Route path="/hrm/admin" element={<WorkspaceModuleGuard moduleKey="hrm"><HrmModulePage section="admin" /></WorkspaceModuleGuard>} />
              <Route path="/workflows" element={<WorkspaceModuleGuard moduleKey="workflows"><WorkflowsModulePage /></WorkspaceModuleGuard>} />
              <Route path="/workflows/new" element={<WorkspaceModuleGuard moduleKey="workflows"><WorkflowDesignerPage /></WorkspaceModuleGuard>} />
              <Route path="/workflows/:definitionId/edit" element={<WorkspaceModuleGuard moduleKey="workflows"><WorkflowDesignerPage /></WorkspaceModuleGuard>} />
              <Route path="/workflows/instances/:instanceId" element={<WorkspaceModuleGuard moduleKey="workflows"><WorkflowInstanceDetailPage /></WorkspaceModuleGuard>} />

              {/* Specialist Projects & Tasks Application */}
              <Route path="/projects" element={<WorkspaceModuleGuard moduleKey="projects"><ProjectsPortfolioOverviewPage /></WorkspaceModuleGuard>} />
              <Route path="/projects/list" element={<WorkspaceModuleGuard moduleKey="projects"><ProjectsDirectoryPage /></WorkspaceModuleGuard>} />
              <Route path="/projects/planning" element={<WorkspaceModuleGuard moduleKey="projects"><ProjectsPlanningHubPage /></WorkspaceModuleGuard>} />
              <Route path="/projects/resources" element={<WorkspaceModuleGuard moduleKey="projects"><ProjectsResourcesPage /></WorkspaceModuleGuard>} />
              <Route path="/projects/financials" element={<WorkspaceModuleGuard moduleKey="projects"><ProjectsFinancialControlPage /></WorkspaceModuleGuard>} />
              <Route path="/projects/risks" element={<WorkspaceModuleGuard moduleKey="projects"><ProjectsRisksAndChangesPage /></WorkspaceModuleGuard>} />
              <Route path="/projects/reports" element={<WorkspaceModuleGuard moduleKey="projects"><ProjectsReportsPage /></WorkspaceModuleGuard>} />
              <Route path="/projects/admin" element={<WorkspaceModuleGuard moduleKey="projects"><ProjectsAdminPage /></WorkspaceModuleGuard>} />
              <Route path="/projects/:projectId" element={<WorkspaceModuleGuard moduleKey="projects"><ProjectDetail360Page /></WorkspaceModuleGuard>} />
              <Route path="/tasks" element={<WorkspaceModuleGuard moduleKey="tasks"><TasksMasterHubPage /></WorkspaceModuleGuard>} />

              {/* Specialist Calendar & Meetings 2.0 Applications */}
              <Route path="/calendar" element={<WorkspaceModuleGuard moduleKey="calendar"><CalendarOverviewPage /></WorkspaceModuleGuard>} />
              <Route path="/calendar/calendars" element={<WorkspaceModuleGuard moduleKey="calendar"><MyCalendarsPage /></WorkspaceModuleGuard>} />
              <Route path="/calendar/team" element={<WorkspaceModuleGuard moduleKey="calendar"><TeamPlanningPage /></WorkspaceModuleGuard>} />
              <Route path="/calendar/resources" element={<WorkspaceModuleGuard moduleKey="calendar"><ResourcesBookingPage /></WorkspaceModuleGuard>} />
              <Route path="/calendar/reports" element={<WorkspaceModuleGuard moduleKey="calendar"><CalendarAnalyticsPage /></WorkspaceModuleGuard>} />
              <Route path="/calendar/admin" element={<WorkspaceModuleGuard moduleKey="calendar"><CalendarAdminPage /></WorkspaceModuleGuard>} />
              <Route path="/meetings" element={<WorkspaceModuleGuard moduleKey="meetings"><MeetingsOverviewPage /></WorkspaceModuleGuard>} />
              <Route path="/meetings/list" element={<WorkspaceModuleGuard moduleKey="meetings"><MeetingsDirectoryPage /></WorkspaceModuleGuard>} />
              <Route path="/meetings/decisions" element={<WorkspaceModuleGuard moduleKey="meetings"><DecisionsAndActionsPage /></WorkspaceModuleGuard>} />
              <Route path="/meetings/reports" element={<WorkspaceModuleGuard moduleKey="meetings"><MeetingsReportsPage /></WorkspaceModuleGuard>} />
              <Route path="/meetings/admin" element={<WorkspaceModuleGuard moduleKey="meetings"><MeetingsAdminPage /></WorkspaceModuleGuard>} />
              <Route path="/meetings/:meetingId" element={<WorkspaceModuleGuard moduleKey="meetings"><MeetingDetail360Page /></WorkspaceModuleGuard>} />

              {/* Specialist Goals & OKR 2.0 and Habits 2.0 Applications */}
              <Route path="/goals" element={<WorkspaceModuleGuard moduleKey="goals"><GoalsOverviewPage /></WorkspaceModuleGuard>} />
              <Route path="/goals/planning" element={<WorkspaceModuleGuard moduleKey="goals"><GoalsPlanningPage /></WorkspaceModuleGuard>} />
              <Route path="/goals/okrs" element={<WorkspaceModuleGuard moduleKey="goals"><OkrManagementPage /></WorkspaceModuleGuard>} />
              <Route path="/goals/execution" element={<WorkspaceModuleGuard moduleKey="goals"><GoalsExecutionReviewsPage /></WorkspaceModuleGuard>} />
              <Route path="/goals/reports" element={<WorkspaceModuleGuard moduleKey="goals"><GoalsReportsPage /></WorkspaceModuleGuard>} />
              <Route path="/goals/admin" element={<WorkspaceModuleGuard moduleKey="goals"><GoalsAdminPage /></WorkspaceModuleGuard>} />
              <Route path="/goals/:goalId" element={<WorkspaceModuleGuard moduleKey="goals"><GoalDetail360Page /></WorkspaceModuleGuard>} />

              <Route path="/habits" element={<WorkspaceModuleGuard moduleKey="habits"><HabitsOverviewPage /></WorkspaceModuleGuard>} />
              <Route path="/habits/directory" element={<WorkspaceModuleGuard moduleKey="habits"><HabitsDirectoryPage /></WorkspaceModuleGuard>} />
              <Route path="/habits/tracking" element={<WorkspaceModuleGuard moduleKey="habits"><HabitsTrackingPage /></WorkspaceModuleGuard>} />
              <Route path="/habits/programs" element={<WorkspaceModuleGuard moduleKey="habits"><HabitsProgramsSharingPage /></WorkspaceModuleGuard>} />
              <Route path="/habits/reports" element={<WorkspaceModuleGuard moduleKey="habits"><HabitsReportsPage /></WorkspaceModuleGuard>} />
              <Route path="/habits/admin" element={<WorkspaceModuleGuard moduleKey="habits"><HabitsAdminPage /></WorkspaceModuleGuard>} />

              {/* Specialist Chat 2.0 & Operational Records 2.0 Applications */}
              <Route path="/chat" element={<WorkspaceModuleGuard moduleKey="chat"><ChatWorkspacePage /></WorkspaceModuleGuard>} />
              <Route path="/chat/channels" element={<WorkspaceModuleGuard moduleKey="chat"><ChatChannelsAdminPage /></WorkspaceModuleGuard>} />
              <Route path="/chat/search" element={<WorkspaceModuleGuard moduleKey="chat"><ChatSearchSavedPage /></WorkspaceModuleGuard>} />
              <Route path="/chat/admin" element={<WorkspaceModuleGuard moduleKey="chat"><ChatReportsAdminPage /></WorkspaceModuleGuard>} />

              <Route path="/operational-records" element={<WorkspaceModuleGuard moduleKey="operational-records"><OperationalRecordsDashboardPage /></WorkspaceModuleGuard>} />
              <Route path="/operational-records/registries" element={<WorkspaceModuleGuard moduleKey="operational-records"><OperationalRegistriesSchemaPage /></WorkspaceModuleGuard>} />
              <Route path="/operational-records/intake" element={<WorkspaceModuleGuard moduleKey="operational-records"><OperationalIntakeEscalationPage /></WorkspaceModuleGuard>} />
              <Route path="/operational-records/reports" element={<WorkspaceModuleGuard moduleKey="operational-records"><OperationalReportsAdminPage /></WorkspaceModuleGuard>} />
              <Route path="/operational-records/:recordId" element={<WorkspaceModuleGuard moduleKey="operational-records"><OperationalRecordDetailPage /></WorkspaceModuleGuard>} />

              {/* Specialist Notes 2.0, DAM 2.0, Content Operations 2.0 & Procurement 2.0 */}
              <Route
                path="/notes"
                element={
                  <WorkspaceModuleGuard moduleKey="notes">
                    <NotesWorkspacePage />
                  </WorkspaceModuleGuard>
                }
              />
              <Route
                path="/notes/notebooks"
                element={
                  <WorkspaceModuleGuard moduleKey="notes">
                    <NotesNotebooksDiscoveryPage initialTab="notebooks" />
                  </WorkspaceModuleGuard>
                }
              />
              <Route
                path="/notes/discovery"
                element={
                  <WorkspaceModuleGuard moduleKey="notes">
                    <NotesNotebooksDiscoveryPage initialTab="discovery" />
                  </WorkspaceModuleGuard>
                }
              />
              <Route
                path="/notes/templates"
                element={
                  <WorkspaceModuleGuard moduleKey="notes">
                    <NotesTemplatesReportsPage initialTab="templates" />
                  </WorkspaceModuleGuard>
                }
              />
              <Route
                path="/notes/reports"
                element={
                  <WorkspaceModuleGuard moduleKey="notes">
                    <NotesTemplatesReportsPage initialTab="reports" />
                  </WorkspaceModuleGuard>
                }
              />

              <Route
                path="/dam"
                element={
                  <WorkspaceModuleGuard moduleKey="dam">
                    <DamLibraryPage />
                  </WorkspaceModuleGuard>
                }
              />
              <Route
                path="/dam/organize"
                element={
                  <WorkspaceModuleGuard moduleKey="dam">
                    <DamOrganizeGovernancePage initialTab="organize" />
                  </WorkspaceModuleGuard>
                }
              />
              <Route
                path="/dam/governance"
                element={
                  <WorkspaceModuleGuard moduleKey="dam">
                    <DamOrganizeGovernancePage initialTab="governance" />
                  </WorkspaceModuleGuard>
                }
              />
              <Route
                path="/dam/usage"
                element={
                  <WorkspaceModuleGuard moduleKey="dam">
                    <DamUsageReportsPage initialTab="usage" />
                  </WorkspaceModuleGuard>
                }
              />
              <Route
                path="/dam/reports"
                element={
                  <WorkspaceModuleGuard moduleKey="dam">
                    <DamUsageReportsPage initialTab="reports" />
                  </WorkspaceModuleGuard>
                }
              />

              <Route
                path="/content"
                element={
                  <WorkspaceModuleGuard moduleKey="content">
                    <ContentDashboardPage />
                  </WorkspaceModuleGuard>
                }
              />
              <Route
                path="/content/ideas"
                element={
                  <WorkspaceModuleGuard moduleKey="content">
                    <ContentIdeasWorkflowPage initialTab="ideas" />
                  </WorkspaceModuleGuard>
                }
              />
              <Route
                path="/content/workflow"
                element={
                  <WorkspaceModuleGuard moduleKey="content">
                    <ContentIdeasWorkflowPage initialTab="workflow" />
                  </WorkspaceModuleGuard>
                }
              />
              <Route
                path="/content/calendar"
                element={
                  <WorkspaceModuleGuard moduleKey="content">
                    <ContentCalendarPublicationsReportsPage initialTab="calendar" />
                  </WorkspaceModuleGuard>
                }
              />
              <Route
                path="/content/publications"
                element={
                  <WorkspaceModuleGuard moduleKey="content">
                    <ContentCalendarPublicationsReportsPage initialTab="publications" />
                  </WorkspaceModuleGuard>
                }
              />
              <Route
                path="/content/reports"
                element={
                  <WorkspaceModuleGuard moduleKey="content">
                    <ContentCalendarPublicationsReportsPage initialTab="reports" />
                  </WorkspaceModuleGuard>
                }
              />

              <Route
                path="/procurement"
                element={
                  <WorkspaceModuleGuard moduleKey="procurement">
                    <ProcurementWorkspacePage />
                  </WorkspaceModuleGuard>
                }
              />

              {import.meta.env.DEV && OceanComponentReferencePage && (
                <Route
                  path="/dev/ocean-reference"
                  element={
                    <React.Suspense
                      fallback={
                        <div className="p-6 text-[13px] text-[var(--tadbir-text-muted)]">
                          در حال بارگذاری مرجع اجزا...
                        </div>
                      }
                    >
                      <OceanComponentReferencePage />
                    </React.Suspense>
                  }
                />
              )}

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AppShell>
        </BrowserRouter>
        </EngagementProvider>
      </TadbirProvider>
    </AdminStoreProvider>
  );
}
