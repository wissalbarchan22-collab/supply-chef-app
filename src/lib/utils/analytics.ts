/**
 * Analytics utility for tracking user behavior
 */

// Event categories
export enum EventCategory {
  AUTH = 'auth',
  INVENTORY = 'inventory',
  ORDERS = 'orders',
  SUPPLIERS = 'suppliers',
  PRODUCTS = 'products',
  NAVIGATION = 'navigation',
  ENGAGEMENT = 'engagement'
}

// Event actions
export enum EventAction {
  // Auth actions
  SIGN_UP = 'sign_up',
  SIGN_IN = 'sign_in',
  SIGN_OUT = 'sign_out',
  RESET_PASSWORD = 'reset_password',
  
  // Inventory actions
  ADD_ITEM = 'add_item',
  UPDATE_ITEM = 'update_item',
  DELETE_ITEM = 'delete_item',
  ADD_STORAGE = 'add_storage',
  
  // Order actions
  CREATE_ORDER = 'create_order',
  UPDATE_ORDER = 'update_order',
  CANCEL_ORDER = 'cancel_order',
  
  // Supplier actions
  ADD_SUPPLIER = 'add_supplier',
  UPDATE_SUPPLIER = 'update_supplier',
  DELETE_SUPPLIER = 'delete_supplier',
  
  // Product actions
  ADD_PRODUCT = 'add_product',
  UPDATE_PRODUCT = 'update_product',
  DELETE_PRODUCT = 'delete_product',
  
  // Navigation actions
  PAGE_VIEW = 'page_view',
  CLICK = 'click',
  
  // Engagement actions
  SEARCH = 'search',
  FILTER = 'filter',
  SORT = 'sort'
}

// Analytics interface
interface AnalyticsEvent {
  category: EventCategory;
  action: EventAction;
  label?: string;
  value?: number;
  properties?: Record<string, any>;
}

// Analytics service
class AnalyticsService {
  private isInitialized = false;
  private userId: string | null = null;
  private businessId: string | null = null;
  
  /**
   * Initialize analytics service
   * 
   * @param userId - User ID
   * @param businessId - Business ID
   */
  initialize(userId?: string, businessId?: string): void {
    this.isInitialized = true;
    this.userId = userId || null;
    this.businessId = businessId || null;
    
    // This would be replaced with actual analytics initialization
    // Example: GoogleAnalytics.initialize(import.meta.env.VITE_GA_TRACKING_ID);
    
    console.debug('Analytics initialized', { userId, businessId });
  }
  
  /**
   * Set user ID
   * 
   * @param userId - User ID
   */
  setUserId(userId: string): void {
    this.userId = userId;
    
    // This would be replaced with actual analytics implementation
    // Example: GoogleAnalytics.setUserId(userId);
    
    console.debug('Analytics user ID set', { userId });
  }
  
  /**
   * Set business ID
   * 
   * @param businessId - Business ID
   */
  setBusinessId(businessId: string): void {
    this.businessId = businessId;
    
    // This would be replaced with actual analytics implementation
    // Example: GoogleAnalytics.setUserProperty('businessId', businessId);
    
    console.debug('Analytics business ID set', { businessId });
  }
  
  /**
   * Track an event
   * 
   * @param event - Event to track
   */
  trackEvent(event: AnalyticsEvent): void {
    if (!this.isInitialized) {
      console.warn('Analytics not initialized');
      return;
    }
    
    // Add user and business IDs to properties
    const properties = {
      ...event.properties,
      userId: this.userId,
      businessId: this.businessId
    };
    
    // This would be replaced with actual analytics implementation
    // Example: GoogleAnalytics.trackEvent(event.category, event.action, event.label, event.value, properties);
    
    console.debug('Analytics event tracked', { ...event, properties });
  }
  
  /**
   * Track a page view
   * 
   * @param pageName - Page name
   * @param path - Page path
   */
  trackPageView(pageName: string, path: string): void {
    this.trackEvent({
      category: EventCategory.NAVIGATION,
      action: EventAction.PAGE_VIEW,
      label: pageName,
      properties: { path }
    });
  }
}

// Create singleton instance
export const analytics = new AnalyticsService();

export default analytics;