/**
 * Standardized API routes for SupplyChef
 * 
 * This module defines all API routes following RESTful conventions:
 * - Use path parameters for resource identification
 * - Use query parameters only for filtering, sorting, and pagination
 * - Consistent parameter naming across all endpoints
 */

/**
 * Base API path
 */
export const API_BASE = '/api';

/**
 * Inventory routes
 */
export const INVENTORY_ROUTES = {
  /**
   * Get all inventory items
   * @param businessId - The business ID
   * @query page - Page number (1-based)
   * @query limit - Number of items per page
   * @query query - Search query for text fields
   * @query status - Filter by status
   * @query category - Filter by category
   * @query sortBy - Field to sort by
   * @query sortDir - Sort direction: 'asc' or 'desc'
   */
  GET_ITEMS: `${API_BASE}/businesses/:businessId/inventory`,
  
  /**
   * Get a single inventory item
   * @param id - The inventory item ID
   */
  GET_ITEM: `${API_BASE}/inventory/:id`,
  
  /**
   * Create a new inventory item
   * @param businessId - The business ID
   */
  CREATE_ITEM: `${API_BASE}/businesses/:businessId/inventory`,
  
  /**
   * Update an inventory item
   * @param id - The inventory item ID
   */
  UPDATE_ITEM: `${API_BASE}/inventory/:id`,
  
  /**
   * Delete an inventory item
   * @param id - The inventory item ID
   */
  DELETE_ITEM: `${API_BASE}/inventory/:id`,
  
  /**
   * Get low stock items
   * @param businessId - The business ID
   */
  GET_LOW_STOCK: `${API_BASE}/businesses/:businessId/inventory/low-stock`
};

/**
 * Supplier routes
 */
export const SUPPLIER_ROUTES = {
  /**
   * Get all suppliers
   * @param businessId - The business ID
   * @query page - Page number (1-based)
   * @query limit - Number of items per page
   * @query query - Search query for text fields
   * @query status - Filter by status
   * @query category - Filter by category
   * @query sortBy - Field to sort by
   * @query sortDir - Sort direction: 'asc' or 'desc'
   */
  GET_SUPPLIERS: `${API_BASE}/businesses/:businessId/suppliers`,
  
  /**
   * Get a single supplier
   * @param id - The supplier ID
   */
  GET_SUPPLIER: `${API_BASE}/suppliers/:id`,
  
  /**
   * Create a new supplier
   * @param businessId - The business ID
   */
  CREATE_SUPPLIER: `${API_BASE}/businesses/:businessId/suppliers`,
  
  /**
   * Update a supplier
   * @param id - The supplier ID
   */
  UPDATE_SUPPLIER: `${API_BASE}/suppliers/:id`,
  
  /**
   * Delete a supplier
   * @param id - The supplier ID
   */
  DELETE_SUPPLIER: `${API_BASE}/suppliers/:id`,
  
  /**
   * Get suppliers by category
   * @param businessId - The business ID
   * @param category - The category
   */
  GET_BY_CATEGORY: `${API_BASE}/businesses/:businessId/suppliers/category/:category`
};

/**
 * Product routes
 */
export const PRODUCT_ROUTES = {
  /**
   * Get all products for a supplier
   * @param supplierId - The supplier ID
   * @query page - Page number (1-based)
   * @query limit - Number of items per page
   * @query query - Search query for text fields
   * @query status - Filter by status
   * @query category - Filter by category
   * @query sortBy - Field to sort by
   * @query sortDir - Sort direction: 'asc' or 'desc'
   */
  GET_PRODUCTS: `${API_BASE}/suppliers/:supplierId/products`,
  
  /**
   * Get a single product
   * @param id - The product ID
   */
  GET_PRODUCT: `${API_BASE}/products/:id`,
  
  /**
   * Create a new product
   * @param supplierId - The supplier ID
   */
  CREATE_PRODUCT: `${API_BASE}/suppliers/:supplierId/products`,
  
  /**
   * Update a product
   * @param id - The product ID
   */
  UPDATE_PRODUCT: `${API_BASE}/products/:id`,
  
  /**
   * Delete a product
   * @param id - The product ID
   */
  DELETE_PRODUCT: `${API_BASE}/products/:id`,
  
  /**
   * Get products by category
   * @param category - The category
   */
  GET_BY_CATEGORY: `${API_BASE}/products/category/:category`
};

/**
 * Order routes
 */
export const ORDER_ROUTES = {
  /**
   * Get all orders for a business
   * @param businessId - The business ID
   * @query page - Page number (1-based)
   * @query limit - Number of items per page
   * @query status - Filter by status
   * @query fromDate - Filter by date range start
   * @query toDate - Filter by date range end
   * @query sortBy - Field to sort by
   * @query sortDir - Sort direction: 'asc' or 'desc'
   */
  GET_ORDERS: `${API_BASE}/businesses/:businessId/orders`,
  
  /**
   * Get a single order
   * @param id - The order ID
   */
  GET_ORDER: `${API_BASE}/orders/:id`,
  
  /**
   * Create a new order
   * @param businessId - The business ID
   * @param supplierId - The supplier ID
   */
  CREATE_ORDER: `${API_BASE}/businesses/:businessId/suppliers/:supplierId/orders`,
  
  /**
   * Update an order's status
   * @param id - The order ID
   */
  UPDATE_STATUS: `${API_BASE}/orders/:id/status`
};

/**
 * Storage area routes
 */
export const STORAGE_ROUTES = {
  /**
   * Get all storage areas for a business
   * @param businessId - The business ID
   */
  GET_STORAGE_AREAS: `${API_BASE}/businesses/:businessId/storage`,
  
  /**
   * Get a single storage area
   * @param id - The storage area ID
   */
  GET_STORAGE_AREA: `${API_BASE}/storage/:id`,
  
  /**
   * Create a new storage area
   * @param businessId - The business ID
   */
  CREATE_STORAGE_AREA: `${API_BASE}/businesses/:businessId/storage`,
  
  /**
   * Update a storage area
   * @param id - The storage area ID
   */
  UPDATE_STORAGE_AREA: `${API_BASE}/storage/:id`,
  
  /**
   * Delete a storage area
   * @param id - The storage area ID
   */
  DELETE_STORAGE_AREA: `${API_BASE}/storage/:id`
};

/**
 * Helper function to build a URL with path parameters
 * 
 * @param route - The route template
 * @param params - The path parameters
 * @returns The URL with path parameters replaced
 */
export function buildUrl(route: string, params: Record<string, string>) {
  let url = route;
  
  // Replace path parameters
  Object.entries(params).forEach(([key, value]) => {
    url = url.replace(`:${key}`, value);
  });
  
  return url;
}

/**
 * Helper function to build a URL with query parameters
 * 
 * @param url - The base URL
 * @param params - The query parameters
 * @returns The URL with query parameters added
 */
export function addQueryParams(url: string, params: Record<string, any>) {
  const queryParams = new URLSearchParams();
  
  // Add query parameters
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      queryParams.append(key, value.toString());
    }
  });
  
  const queryString = queryParams.toString();
  if (queryString) {
    return `${url}?${queryString}`;
  }
  
  return url;
}