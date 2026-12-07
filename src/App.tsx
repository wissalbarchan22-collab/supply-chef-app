import { Suspense, lazy, useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ErrorBoundary } from 'react-error-boundary';
import ErrorFallback from './components/layout/ErrorFallback';
import LoadingScreen from './components/layout/LoadingScreen';
import ProtectedRoute from './components/layout/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import AuthLayout from './components/layout/AuthLayout';
import { checkSupabaseConnection } from './lib/supabase';
import SupabaseConnectionMonitor from './components/SupabaseConnectionMonitor';

// Lazy load pages for better performance
const LoginPage = lazy(() => import('./pages/auth/Login'));
const CountrySelector = lazy(() => import('./pages/onboarding/CountrySelector'));
const AccountSetup = lazy(() => import('./pages/auth/AccountSetup'));
const BusinessType = lazy(() => import('./pages/onboarding/BusinessType'));
const BusinessSetup = lazy(() => import('./pages/onboarding/BusinessSetup'));
const BusinessSuccess = lazy(() => import('./pages/onboarding/BusinessSuccess'));
const JoinTeam = lazy(() => import('./pages/auth/JoinTeam'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const AllPreferences = lazy(() => import('./pages/restaurant/settings/AllPreferences'));
const NotificationSettings = lazy(() => import('./pages/restaurant/settings/NotificationSettings'));
const ProfileSettings = lazy(() => import('./pages/restaurant/settings/ProfileSettings'));
const TvaCategoriesPage = lazy(() => import('./pages/restaurant/settings/TvaCategoriesPage'));
const UpcomingOrders = lazy(() => import('./pages/restaurant/orders_screens/UpcomingOrders'));
const OrderDetails = lazy(() => import('./pages/restaurant/orders_screens/OrderDetails'));
const OrderGuide = lazy(() => import('./pages/restaurant/orders_screens/OrderGuide'));
const SendOrder = lazy(() => import('./pages/restaurant/orders_screens/SendOrder'));
const RestaurantProfile = lazy(() => import('./pages/restaurant/RestaurantProfile'));
const WarehouseSetup = lazy(() => import('./pages/restaurant/WarehouseSetup'));
const SupplierProfile = lazy(() => import('./pages/supplier/SupplierProfile'));
const SupplierBusinessPreferences = lazy(() => import('./pages/supplier/mycompany/BusinessPreferences'));
const MyCompany = lazy(() => import('./pages/supplier/mycompany/MyCompany'));
const AddTeamMember = lazy(() => import('./pages/supplier/mycompany/AddTeamMember'));
const AssignRoles = lazy(() => import('./pages/supplier/mycompany/AssignRoles'));
const DeliveryDaysAndCutoff = lazy(() => import('./pages/supplier/mycompany/DeliveryDaysAndCutoff'));
const SupplierCatalog = lazy(() => import('./pages/supplier/SupplierCatalog'));
const MyCatalog = lazy(() => import('./pages/supplier/catalog/MyCatalog'));
const AddInternalProduct = lazy(() => import('./pages/supplier/catalog/AddInternalProduct'));
const InternalCategoryProducts = lazy(() => import('./pages/supplier/catalog/InternalCategoryProducts'));
const AddNewCategory = lazy(() => import('./pages/supplier/catalog/AddNewCategory'));
const SupplierHomeScreen = lazy(() => import('./pages/supplier/home_screens/HomeScreen'));
const SupplierNotifications = lazy(() => import('./pages/supplier/home_screens/Notifications'));
const CustomerOrderHistory = lazy(() => import('./pages/supplier/chat/CustomerOrderHistory'));
const ChatScreen = lazy(() => import('./pages/supplier/chat/ChatScreen'));
const SupplierChatSettings = lazy(() => import('./pages/supplier/chat/ChatSettings'));
const CategoryProducts = lazy(() => import('./pages/supplier/CategoryProducts'));
const AddProduct = lazy(() => import('./pages/supplier/AddProduct'));
const HomeScreen = lazy(() => import('./pages/restaurant/home_screens/HomeScreen'));
const StockOverview = lazy(() => import('./pages/restaurant/home_screens/StockOverview'));
const LowStock = lazy(() => import('./pages/restaurant/home_screens/LowStock'));
const Waste = lazy(() => import('./pages/restaurant/home_screens/Waste'));
const Notifications = lazy(() => import('./pages/restaurant/home_screens/Notifications'));
const AddStockCount = lazy(() => import('./pages/restaurant/home_screens/AddStockCount'));
const AddWaste = lazy(() => import('./pages/restaurant/home_screens/AddWaste'));
const SupportChat = lazy(() => import('./pages/restaurant/home_screens/SupportChat'));
const SuppliersCategory = lazy(() => import('./pages/restaurant/chat_screens/SuppliersCategory'));
const CategorySuppliers = lazy(() => import('./pages/restaurant/chat_screens/CategorySuppliers'));
const AddExternalSupplier = lazy(() => import('./pages/restaurant/chat_screens/AddExternalSupplier'));
const SuppliersChat = lazy(() => import('./pages/restaurant/chat_screens/SuppliersChat'));
const SupplierChat = lazy(() => import('./pages/restaurant/chat_screens/SupplierChat'));
const ChatSettings = lazy(() => import('./pages/restaurant/chat_screens/ChatSettings'));
const AddTeamMemberChat = lazy(() => import('./pages/restaurant/chat_screens/AddTeamMember'));
const BusinessPreferences = lazy(() => import('./pages/restaurant/my_business_screens/BusinessPreferences'));
const AddBusiness = lazy(() => import('./pages/restaurant/my_business_screens/AddBusiness'));
const BusinessInfo = lazy(() => import('./pages/restaurant/my_business_screens/BusinessInfo'));
const RestaurantAssignRoles = lazy(() => import('./pages/restaurant/my_business_screens/AssignRoles'));
const RestaurantAddTeamMember = lazy(() => import('./pages/restaurant/my_business_screens/AddTeamMember'));
const Marketplace = lazy(() => import('./pages/restaurant/marketplace_screens/Marketplace'));
const MarketplaceFilter = lazy(() => import('./pages/restaurant/marketplace_screens/MarketplaceFilter'));
const MarketplaceCart = lazy(() => import('./pages/restaurant/marketplace_screens/MarketplaceCart'));
const MarketplaceViewOrder = lazy(() => import('./pages/restaurant/marketplace_screens/MarketplaceViewOrder'));
const MarketplacePlaceOrder = lazy(() => import('./pages/restaurant/marketplace_screens/MarketplacePlaceOrder'));
const CategoryItems = lazy(() => import('./pages/restaurant/marketplace_screens/CategoryItems'));
const ItemDetails = lazy(() => import('./pages/restaurant/marketplace_screens/ItemDetails'));
const SupplierProducts = lazy(() => import('./pages/restaurant/marketplace_screens/SupplierProducts'));
const InventoryStock = lazy(() => import('./pages/restaurant/inventory_screens/InventoryStock'));
// SupplyChef AI (module IA : marges, prévisions, commandes, brief)
const AiDashboard = lazy(() => import('./pages/restaurant/ai_screens/AiDashboard'));
const AiRecipesMargins = lazy(() => import('./pages/restaurant/ai_screens/RecipesMargins'));
const AiForecasting = lazy(() => import('./pages/restaurant/ai_screens/Forecasting'));
const AiOrderSuggestions = lazy(() => import('./pages/restaurant/ai_screens/OrderSuggestions'));
const AiBrief = lazy(() => import('./pages/restaurant/ai_screens/AiBrief'));
const InventoryDashboard = lazy(() => import('./pages/restaurant/inventory_screens/InventoryDashboard'));
const AddStorage = lazy(() => import('./pages/restaurant/inventory_screens/AddStorage'));
const StorageAreaCategories = lazy(() => import('./pages/restaurant/inventory_screens/StorageAreaCategories'));
const StockHistory = lazy(() => import('./pages/restaurant/inventory_screens/StockHistory'));
const WasteLogging = lazy(() => import('./pages/restaurant/inventory_screens/WasteLogging'));
const SupplierOrderHistory = lazy(() => import('./pages/restaurant/chat_screens/SupplierOrderHistory'));
const HelpAndSupport = lazy(() => import('./pages/restaurant/help_and_support/HelpAndSupport'));
const ContactUs = lazy(() => import('./pages/restaurant/help_and_support/ContactUs'));
const FAQ = lazy(() => import('./pages/restaurant/help_and_support/FAQ'));
const HelpCenterTopics = lazy(() => import('./pages/restaurant/help_and_support/HelpCenterTopics'));
const TopicDetail = lazy(() => import('./pages/restaurant/help_and_support/TopicDetail'));
const SupplierHelpAndSupport = lazy(() => import('./pages/supplier/help_and_support/HelpAndSupport'));
const SupplierContactUs = lazy(() => import('./pages/supplier/help_and_support/ContactUs'));
const SupplierFAQ = lazy(() => import('./pages/supplier/help_and_support/FAQ'));
const SupplierHelpCenterTopics = lazy(() => import('./pages/supplier/help_and_support/HelpCenterTopics'));
const SupplierHelpTopic = lazy(() => import('./pages/supplier/help_and_support/HelpTopic'));
const WhatsAppTemplates = lazy(() => import('./pages/restaurant/chat_screens/WhatsAppTemplates'));
const NotFound = lazy(() => import('./pages/NotFound'));
const SupabaseDiagnostics = lazy(() => import('./pages/admin/SupabaseDiagnostics'));
const SupplierLayout = lazy(() => import('./components/layout/SupplierLayout'));
const SupplierUpcomingOrders = lazy(() => import('./pages/supplier/orders/UpcomingOrders'));
const SupplierOrderDetails = lazy(() => import('./pages/supplier/orders/details/OrderDetails'));
const EditOrder = lazy(() => import('./pages/supplier/orders/edit/EditOrder'));
const MyCampaigns = lazy(() => import('./pages/supplier/marketing/MyCampaigns'));
const EditCampaign = lazy(() => import('./pages/supplier/marketing/EditCampaign'));
const NewCampaign = lazy(() => import('./pages/supplier/marketing/NewCampaign'));
const SelectProduct = lazy(() => import('./pages/supplier/marketing/SelectProduct'));
const SelectCustomer = lazy(() => import('./pages/supplier/marketing/SelectCustomer'));
const CampaignInsights = lazy(() => import('./pages/supplier/marketing/CampaignInsights'));
const SupplierCustomers = lazy(() => import('./pages/supplier/customers/Customers'));
const CustomersFilter = lazy(() => import('./pages/supplier/customers/CustomersFilter'));
const SupplierCustomersChat = lazy(() => import('./pages/supplier/customers/CustomersChat'));
const AddCustomer = lazy(() => import('./pages/supplier/customers/AddCustomer'));
const CustomerProfile = lazy(() => import('./pages/supplier/customers/CustomerProfile'));
const CustomerOrders = lazy(() => import('./pages/supplier/customers/CustomerOrders'));
const EditCustomerProfile = lazy(() => import('./pages/supplier/customers/EditCustomerProfile'));
const CustomerOrderGuide = lazy(() => import('./pages/customers/OrderGuide'));
const SupplierOrderGuide = lazy(() => import('./pages/supplier/OrderGuide'));
const SupplierAllPreferences = lazy(() => import('./pages/supplier/settings/AllPreferences'));
const SupplierProfileSettings = lazy(() => import('./pages/supplier/settings/ProfileSettings'));
const SupplierNotificationSettings = lazy(() => import('./pages/supplier/settings/NotificationSettings'));
const SupplierTvaCategoriesPage = lazy(() => import('./pages/supplier/settings/TvaCategoriesPage'));
const SupplierProfileInfo = lazy(() => import('./pages/restaurant/chat_screens/SupplierProfileInfo'));

// Invitation magic-link landing page — PUBLIC, no auth required
const JoinPage = lazy(() => import('./pages/JoinPage'));


export default function App() {
  const [isConnected, setIsConnected] = useState<boolean | null>(null);

  useEffect(() => {
    const checkConnection = async () => {
      const connected = await checkSupabaseConnection();
      setIsConnected(connected);
    };
    checkConnection();
  }, []);

  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>

          {/* PUBLIC — invitation magic-link page
              Must be BEFORE ProtectedRoute wrappers.
              Reached via WhatsApp invite link: /join?token=xxx
              No login required. */}
          <Route path="/join" element={<JoinPage />} />

          {/* Auth Routes */}
          <Route element={<AuthLayout />}>
            <Route path="/" element={<LoginPage />} />
            <Route path="/country-selector" element={<CountrySelector />} />
            <Route path="/account-setup" element={<AccountSetup />} />
            <Route path="/business-type" element={<BusinessType />} />
            <Route path="/business-setup" element={<BusinessSetup />} />
            <Route path="/business-success" element={<BusinessSuccess />} />
            <Route path="/join-team" element={<JoinTeam />} />
            <Route path="/supplier/business-profile" element={<SupplierProfile />} />
            <Route path="/restaurant/business-profile" element={<RestaurantProfile />} />
          </Route>

          {/* Protected Restaurant Routes */}
          <Route element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/settings" element={<AllPreferences />} />
            <Route path="/settings/notifications" element={<NotificationSettings />} />
            <Route path="/settings/profile" element={<ProfileSettings />} />
            <Route path="/settings/tva-categories" element={<TvaCategoriesPage />} />
            <Route path="/orders" element={<UpcomingOrders />} />
            <Route path="/orders/:id" element={<OrderDetails />} />
            <Route path="/orders/guide" element={<OrderGuide />} />
            <Route path="/orders/send" element={<SendOrder />} />
            <Route path="/restaurant/business-profile" element={<RestaurantProfile />} />
            <Route path="/restaurant/warehouse-setup" element={<WarehouseSetup />} />
            <Route path="/restaurant/home_screens/HomeScreen" element={<HomeScreen />} />
            <Route path="/restaurant/home_screens/StockOverview" element={<StockOverview />} />
            <Route path="/restaurant/home_screens/LowStock" element={<LowStock />} />
            <Route path="/restaurant/home_screens/Waste" element={<Waste />} />
            <Route path="/restaurant/home_screens/Notifications" element={<Notifications />} />
            <Route path="/restaurant/home_screens/AddStockCount" element={<AddStockCount />} />
            <Route path="/restaurant/home_screens/AddWaste" element={<AddWaste />} />
            <Route path="/restaurant/home_screens/SupportChat" element={<SupportChat />} />
            <Route path="/restaurant/chat_screens/suppliers-category" element={<SuppliersCategory />} />
            <Route path="/restaurant/chat_screens/category/:categoryId" element={<CategorySuppliers />} />
            <Route path="/restaurant/chat_screens/add-external-supplier" element={<AddExternalSupplier />} />
            <Route path="/restaurant/chat_screens/suppliers-chat" element={<SuppliersChat />} />
            <Route path="/restaurant/chat_screens/supplier/:supplierId" element={<SupplierChat />} />
            <Route path="/restaurant/chat_screens/supplier/:supplierId/profile" element={<SupplierProfileInfo />} />
            <Route path="/restaurant/chat_screens/supplier-order-history" element={<SupplierOrderHistory />} />
            <Route path="/restaurant/chat_screens/chat-settings" element={<ChatSettings />} />
            <Route path="/restaurant/chat_screens/add-team-member" element={<AddTeamMemberChat />} />
            <Route path="/restaurant/my_business_screens/business-preferences" element={<BusinessPreferences />} />
            <Route path="/restaurant/my_business_screens/add-business" element={<AddBusiness />} />
            <Route path="/restaurant/my_business_screens/add-team-member" element={<RestaurantAddTeamMember />} />
            <Route path="/restaurant/my_business_screens/business-info" element={<BusinessInfo />} />
            <Route path="/restaurant/my_business_screens/assign-roles" element={<RestaurantAssignRoles />} />
            <Route path="/restaurant/marketplace_screens/marketplace" element={<Marketplace />} />
            <Route path="/restaurant/marketplace_screens/filter" element={<MarketplaceFilter />} />
            <Route path="/restaurant/marketplace_screens/cart" element={<MarketplaceCart />} />
            <Route path="/marketplace/supplier/:supplierId/order" element={<MarketplaceViewOrder />} />
            <Route path="/marketplace/supplier/:supplierId/place-order" element={<MarketplacePlaceOrder />} />
            <Route path="/marketplace/category/:categoryId" element={<CategoryItems />} />
            <Route path="/marketplace/supplier/:supplierId" element={<SupplierProducts />} />
            <Route path="/restaurant/inventory_screens/inventory-stock" element={<InventoryStock />} />
            <Route path="/restaurant/ai" element={<AiDashboard />} />
            <Route path="/restaurant/ai/margins" element={<AiRecipesMargins />} />
            <Route path="/restaurant/ai/forecast" element={<AiForecasting />} />
            <Route path="/restaurant/ai/orders" element={<AiOrderSuggestions />} />
            <Route path="/restaurant/ai/brief" element={<AiBrief />} />
            <Route path="/restaurant/inventory_screens/inventory-dashboard" element={<InventoryDashboard />} />
            <Route path="/restaurant/inventory_screens/add-storage" element={<AddStorage />} />
            <Route path="/restaurant/inventory_screens/storage/:storageId" element={<StorageAreaCategories />} />
            <Route path="/restaurant/inventory_screens/stock-history" element={<StockHistory />} />
            <Route path="/restaurant/inventory_screens/waste-logging" element={<WasteLogging />} />
            <Route path="/restaurant/help_and_support" element={<HelpAndSupport />} />
            <Route path="/restaurant/help_and_support/contact" element={<ContactUs />} />
            <Route path="/restaurant/help_and_support/faq" element={<FAQ />} />
            <Route path="/restaurant/help_and_support/topics" element={<HelpCenterTopics />} />
            <Route path="/restaurant/help_and_support/topics/:categoryId" element={<HelpCenterTopics />} />
            <Route path="/restaurant/help_and_support/topic/:topicId" element={<TopicDetail />} />
            <Route path="/admin/diagnostics" element={<SupabaseDiagnostics />} />
            <Route path="/supplier/customers/:customerId/order-guide" element={<SupplierOrderGuide />} />
            <Route path="/customers/order-guide" element={<CustomerOrderGuide />} />
            <Route path="/supplier/catalog" element={<SupplierCatalog />} />
          </Route>

          {/* Protected Supplier Routes */}
          <Route element={
            <ProtectedRoute>
              <SupplierLayout />
            </ProtectedRoute>
          }>
            <Route path="/supplier/home" element={<SupplierHomeScreen />} />
            <Route path="/supplier/notifications" element={<SupplierNotifications />} />
            <Route path="/supplier/orders" element={<Navigate to="/supplier/orders/upcoming" replace />} />
            <Route path="/supplier/orders/upcoming" element={<SupplierUpcomingOrders />} />
            <Route path="/supplier/orders/:id" element={<SupplierOrderDetails />} />
            <Route path="/supplier/orders/:id/edit" element={<EditOrder />} />
            <Route path="/supplier/my-campaigns" element={<MyCampaigns />} />
            <Route path="/supplier/edit-campaign/:id" element={<EditCampaign />} />
            <Route path="/supplier/new-campaign" element={<NewCampaign />} />
            <Route path="/supplier/select-product" element={<SelectProduct />} />
            <Route path="/supplier/select-customer" element={<SelectCustomer />} />
            <Route path="/supplier/campaign-insights/:id" element={<CampaignInsights />} />
            <Route path="/supplier/customers" element={<SupplierCustomers />} />
            <Route path="/supplier/customers/chat" element={<SupplierCustomersChat />} />
            <Route path="/supplier/chat/:conversationId" element={<ChatScreen />} />
            <Route path="/supplier/customers/add" element={<AddCustomer />} />
            <Route path="/supplier/customers/:customerId/profile" element={<CustomerProfile />} />
            <Route path="/supplier/customers/:customerId/orders" element={<CustomerOrders />} />
            <Route path="/supplier/customers/:customerId/edit" element={<EditCustomerProfile />} />
            <Route path="/supplier/add-product" element={<AddProduct />} />
            <Route path="/supplier/my-catalog" element={<MyCatalog />} />
            <Route path="/supplier/catalog/add-product" element={<AddInternalProduct />} />
            <Route path="/supplier/catalog/edit-product/:productId" element={<AddInternalProduct />} />
            <Route path="/supplier/catalog/add-new-category" element={<AddNewCategory />} />
            <Route path="/supplier/catalog/:categoryId" element={<InternalCategoryProducts />} />
            <Route path="/supplier/order-guide" element={<SupplierOrderGuide />} />
            <Route path="/supplier/my-company" element={<MyCompany />} />
            <Route path="/supplier/mycompany/business-preferences" element={<SupplierBusinessPreferences />} />
            <Route path="/supplier/mycompany/add-team-member" element={<AddTeamMember />} />
            <Route path="/supplier/mycompany/assign-roles" element={<AssignRoles />} />
            <Route path="/supplier/mycompany/delivery-days-cutoff" element={<DeliveryDaysAndCutoff />} />
            <Route path="/supplier/help_and_support" element={<SupplierHelpAndSupport />} />
            <Route path="/supplier/help_and_support/contact" element={<SupplierContactUs />} />
            <Route path="/supplier/help_and_support/faq" element={<SupplierFAQ />} />
            <Route path="/supplier/help_and_support/topics/:categoryId" element={<SupplierHelpCenterTopics />} />
            <Route path="/supplier/help_and_support/topic/:topicId" element={<SupplierHelpTopic />} />
            <Route path="/supplier/settings" element={<SupplierAllPreferences />} />
            <Route path="/supplier/settings/profile" element={<SupplierProfileSettings />} />
            <Route path="/supplier/settings/notifications" element={<SupplierNotificationSettings />} />
            <Route path="/supplier/settings/tva" element={<SupplierTvaCategoriesPage />} />
          </Route>

          {/* Standalone pages without layout */}
          <Route path="/supplier/customers/filter" element={<ProtectedRoute><CustomersFilter /></ProtectedRoute>} />
          <Route path="/supplier/chat/:conversationId/order-history" element={<ProtectedRoute><CustomerOrderHistory /></ProtectedRoute>} />
          <Route path="/supplier/chat/:conversationId/settings" element={<ProtectedRoute><SupplierChatSettings /></ProtectedRoute>} />
          <Route path="/supplier/CategoryProducts" element={<ProtectedRoute><CategoryProducts /></ProtectedRoute>} />

          {/* 404 */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>

      {(import.meta.env.DEV || isConnected === false) && (
        <SupabaseConnectionMonitor
          position="bottom-right"
          showOnlyOnError={!import.meta.env.DEV}
        />
      )}
    </ErrorBoundary>
  );
}