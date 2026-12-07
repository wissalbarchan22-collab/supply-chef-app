import { supabase } from '../supabase';

/**
 * Standardized API client for SupplyChef
 * 
 * This module provides a consistent interface for all API operations,
 * following RESTful conventions and standardized parameter naming.
 */

/**
 * Pagination parameters
 * @param page - Page number (1-based)
 * @param limit - Number of items per page
 */
export interface PaginationParams {
  page?: number;
  limit?: number;
}

/**
 * Sorting parameters
 * @param sortBy - Field to sort by
 * @param sortDir - Sort direction: 'asc' or 'desc'
 */
export interface SortParams {
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

/**
 * Base filter parameters
 * @param query - Search query for text fields
 * @param status - Filter by status
 * @param category - Filter by category
 * @param fromDate - Filter by date range start
 * @param toDate - Filter by date range end
 */
export interface FilterParams {
  query?: string;
  status?: string;
  category?: string;
  fromDate?: string;
  toDate?: string;
}

/**
 * API client for inventory items
 */
export const inventoryApi = {
  /**
   * Get all inventory items for a business
   * 
   * @param businessId - The business ID
   * @param params - Optional filter, sort, and pagination parameters
   * @returns Promise with inventory items
   */
  getItems: async (businessId: string, params?: FilterParams & SortParams & PaginationParams) => {
    if (!businessId) {
      throw new Error('Business ID is required');
    }
    
    let query = supabase
      .from('inventory_items')
      .select('*')
      .eq('business_id', businessId);
    
    // Apply filters
    if (params?.query) {
      query = query.ilike('name', `%${params.query}%`);
    }
    
    if (params?.status) {
      query = query.eq('status', params.status);
    }
    
    if (params?.category) {
      query = query.eq('category', params.category);
    }
    
    if (params?.fromDate) {
      query = query.gte('created_at', params.fromDate);
    }
    
    if (params?.toDate) {
      query = query.lte('created_at', params.toDate);
    }
    
    // Apply sorting
    if (params?.sortBy) {
      const direction = params.sortDir || 'asc';
      query = query.order(params.sortBy, { ascending: direction === 'asc' });
    } else {
      // Default sort by name
      query = query.order('name', { ascending: true });
    }
    
    // Apply pagination
    if (params?.page && params?.limit) {
      const from = (params.page - 1) * params.limit;
      const to = from + params.limit - 1;
      query = query.range(from, to);
    }
    
    const { data, error, count } = await query;
    
    if (error) throw error;
    return { data, count };
  },
  
  /**
   * Get a single inventory item by ID
   * 
   * @param id - The inventory item ID
   * @returns Promise with the inventory item
   */
  getItem: async (id: string) => {
    if (!id) {
      throw new Error('Item ID is required');
    }
    
    const { data, error } = await supabase
      .from('inventory_items')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    return data;
  },
  
  /**
   * Create a new inventory item
   * 
   * @param businessId - The business ID
   * @param item - The inventory item data
   * @returns Promise with the created inventory item
   */
  createItem: async (businessId: string, item: any) => {
    if (!businessId) {
      throw new Error('Business ID is required');
    }
    
    if (!item.name || !item.unit) {
      throw new Error('Name and unit are required');
    }
    
    const { data, error } = await supabase
      .from('inventory_items')
      .insert({
        business_id: businessId,
        ...item
      })
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },
  
  /**
   * Update an inventory item
   * 
   * @param id - The inventory item ID
   * @param updates - The fields to update
   * @returns Promise with the updated inventory item
   */
  updateItem: async (id: string, updates: any) => {
    if (!id) {
      throw new Error('Item ID is required');
    }
    
    const { data, error } = await supabase
      .from('inventory_items')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },
  
  /**
   * Delete an inventory item
   * 
   * @param id - The inventory item ID
   * @returns Promise with success status
   */
  deleteItem: async (id: string) => {
    if (!id) {
      throw new Error('Item ID is required');
    }
    
    const { error } = await supabase
      .from('inventory_items')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    return { success: true };
  }
};

/**
 * API client for suppliers
 */
export const supplierApi = {
  /**
   * Get all suppliers for a business
   * 
   * @param businessId - The business ID
   * @param params - Optional filter, sort, and pagination parameters
   * @returns Promise with suppliers
   */
  getSuppliers: async (businessId: string, params?: FilterParams & SortParams & PaginationParams) => {
    if (!businessId) {
      throw new Error('Business ID is required');
    }
    
    let query = supabase
      .from('suppliers')
      .select('*')
      .or(`business_id.eq.${businessId},is_internal.eq.false`);
    
    // Apply filters
    if (params?.query) {
      query = query.ilike('name', `%${params.query}%`);
    }
    
    if (params?.status) {
      query = query.eq('status', params.status);
    }
    
    if (params?.category) {
      query = query.eq('category', params.category);
    }
    
    // Apply sorting
    if (params?.sortBy) {
      const direction = params.sortDir || 'asc';
      query = query.order(params.sortBy, { ascending: direction === 'asc' });
    } else {
      // Default sort by name
      query = query.order('name', { ascending: true });
    }
    
    // Apply pagination
    if (params?.page && params?.limit) {
      const from = (params.page - 1) * params.limit;
      const to = from + params.limit - 1;
      query = query.range(from, to);
    }
    
    const { data, error, count } = await query;
    
    if (error) throw error;
    return { data, count };
  },
  
  /**
   * Get a single supplier by ID
   * 
   * @param id - The supplier ID
   * @returns Promise with the supplier
   */
  getSupplier: async (id: string) => {
    if (!id) {
      throw new Error('Supplier ID is required');
    }
    
    const { data, error } = await supabase
      .from('suppliers')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    return data;
  },
  
  /**
   * Create a new supplier
   * 
   * @param businessId - The business ID
   * @param supplier - The supplier data
   * @returns Promise with the created supplier
   */
  createSupplier: async (businessId: string, supplier: any) => {
    if (!businessId) {
      throw new Error('Business ID is required');
    }
    
    if (!supplier.name || !supplier.category) {
      throw new Error('Name and category are required');
    }
    
    const { data, error } = await supabase
      .from('suppliers')
      .insert({
        business_id: businessId,
        ...supplier
      })
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },
  
  /**
   * Update a supplier
   * 
   * @param id - The supplier ID
   * @param updates - The fields to update
   * @returns Promise with the updated supplier
   */
  updateSupplier: async (id: string, updates: any) => {
    if (!id) {
      throw new Error('Supplier ID is required');
    }
    
    const { data, error } = await supabase
      .from('suppliers')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },
  
  /**
   * Delete a supplier
   * 
   * @param id - The supplier ID
   * @returns Promise with success status
   */
  deleteSupplier: async (id: string) => {
    if (!id) {
      throw new Error('Supplier ID is required');
    }
    
    const { error } = await supabase
      .from('suppliers')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    return { success: true };
  }
};

/**
 * API client for products (items)
 */
export const productApi = {
  /**
   * Get all products for a supplier
   * 
   * @param supplierId - The supplier ID
   * @param params - Optional filter, sort, and pagination parameters
   * @returns Promise with products
   */
  getProducts: async (supplierId: string, params?: FilterParams & SortParams & PaginationParams) => {
    if (!supplierId) {
      throw new Error('Supplier ID is required');
    }
    
    let query = supabase
      .from('items')
      .select('*')
      .eq('supplier_id', supplierId);
    
    // Apply filters
    if (params?.query) {
      query = query.ilike('name', `%${params.query}%`);
    }
    
    if (params?.status) {
      query = query.eq('status', params.status);
    }
    
    if (params?.category) {
      query = query.eq('category', params.category);
    }
    
    // Apply sorting
    if (params?.sortBy) {
      const direction = params.sortDir || 'asc';
      query = query.order(params.sortBy, { ascending: direction === 'asc' });
    } else {
      // Default sort by name
      query = query.order('name', { ascending: true });
    }
    
    // Apply pagination
    if (params?.page && params?.limit) {
      const from = (params.page - 1) * params.limit;
      const to = from + params.limit - 1;
      query = query.range(from, to);
    }
    
    const { data, error, count } = await query;
    
    if (error) throw error;
    return { data, count };
  },
  
  /**
   * Get a single product by ID
   * 
   * @param id - The product ID
   * @returns Promise with the product
   */
  getProduct: async (id: string) => {
    if (!id) {
      throw new Error('Product ID is required');
    }
    
    const { data, error } = await supabase
      .from('items')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    return data;
  },
  
  /**
   * Create a new product
   * 
   * @param supplierId - The supplier ID
   * @param product - The product data
   * @param isExternal - Whether this is an external product
   * @param businessId - The business ID (for external products)
   * @returns Promise with the created product
   */
  createProduct: async (supplierId: string, product: any, isExternal: boolean = false, businessId?: string) => {
    if (!supplierId) {
      throw new Error('Supplier ID is required');
    }
    
    if (!product.name || !product.unit || product.price === undefined) {
      throw new Error('Name, unit, and price are required');
    }
    
    if (isExternal && !businessId) {
      throw new Error('Business ID is required for external products');
    }
    
    const { data, error } = await supabase
      .from('items')
      .insert({
        supplier_id: supplierId,
        restaurant_id: isExternal ? businessId : null,
        is_external: isExternal,
        ...product
      })
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },
  
  /**
   * Update a product
   * 
   * @param id - The product ID
   * @param updates - The fields to update
   * @returns Promise with the updated product
   */
  updateProduct: async (id: string, updates: any) => {
    if (!id) {
      throw new Error('Product ID is required');
    }
    
    const { data, error } = await supabase
      .from('items')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },
  
  /**
   * Delete a product
   * 
   * @param id - The product ID
   * @returns Promise with success status
   */
  deleteProduct: async (id: string) => {
    if (!id) {
      throw new Error('Product ID is required');
    }
    
    const { error } = await supabase
      .from('items')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    return { success: true };
  }
};

/**
 * API client for orders
 */
export const orderApi = {
  /**
   * Get all orders for a business
   * 
   * @param businessId - The business ID
   * @param params - Optional filter, sort, and pagination parameters
   * @returns Promise with orders
   */
  getOrders: async (businessId: string, params?: FilterParams & SortParams & PaginationParams) => {
    if (!businessId) {
      throw new Error('Business ID is required');
    }
    
    let query = supabase
      .from('orders')
      .select(`
        *,
        suppliers (
          id,
          name,
          logo
        ),
        order_items (
          id,
          product_id,
          quantity,
          unit_price,
          total_price
        )
      `)
      .eq('business_id', businessId);
    
    // Apply filters
    if (params?.status) {
      query = query.eq('status', params.status);
    }
    
    if (params?.fromDate) {
      query = query.gte('delivery_date', params.fromDate);
    }
    
    if (params?.toDate) {
      query = query.lte('delivery_date', params.toDate);
    }
    
    // Apply sorting
    if (params?.sortBy) {
      const direction = params.sortDir || 'asc';
      query = query.order(params.sortBy, { ascending: direction === 'asc' });
    } else {
      // Default sort by created_at descending
      query = query.order('created_at', { ascending: false });
    }
    
    // Apply pagination
    if (params?.page && params?.limit) {
      const from = (params.page - 1) * params.limit;
      const to = from + params.limit - 1;
      query = query.range(from, to);
    }
    
    const { data, error, count } = await query;
    
    if (error) throw error;
    return { data, count };
  },
  
  /**
   * Get a single order by ID
   * 
   * @param id - The order ID
   * @returns Promise with the order
   */
  getOrder: async (id: string) => {
    if (!id) {
      throw new Error('Order ID is required');
    }
    
    const { data, error } = await supabase
      .from('orders')
      .select(`
        *,
        suppliers (
          id,
          name,
          logo
        ),
        order_items (
          id,
          product_id,
          quantity,
          unit_price,
          total_price,
          inventory_items (
            name,
            unit
          )
        )
      `)
      .eq('id', id)
      .single();
    
    if (error) throw error;
    return data;
  },
  
  /**
   * Create a new order
   * 
   * @param businessId - The business ID
   * @param supplierId - The supplier ID
   * @param order - The order data
   * @returns Promise with the created order
   */
  createOrder: async (businessId: string, supplierId: string, order: any) => {
    if (!businessId) {
      throw new Error('Business ID is required');
    }
    
    if (!supplierId) {
      throw new Error('Supplier ID is required');
    }
    
    if (!order.deliveryDate || !order.deliveryTime) {
      throw new Error('Delivery date and time are required');
    }
    
    if (!order.items || !Array.isArray(order.items) || order.items.length === 0) {
      throw new Error('Order must contain at least one item');
    }
    
    // Use the stored procedure to create the order
    const { data, error } = await supabase.rpc('create_order', {
      p_business_id: businessId,
      p_supplier_id: supplierId,
      p_delivery_date: order.deliveryDate,
      p_delivery_time: order.deliveryTime,
      p_subtotal: order.subtotal,
      p_vat: order.vat,
      p_total: order.total,
      p_note: order.note,
      p_items: JSON.stringify(order.items)
    });
    
    if (error) throw error;
    return data;
  },
  
  /**
   * Update an order's status
   * 
   * @param id - The order ID
   * @param status - The new status
   * @returns Promise with the updated order
   */
  updateOrderStatus: async (id: string, status: string) => {
    if (!id) {
      throw new Error('Order ID is required');
    }
    
    if (!status) {
      throw new Error('Status is required');
    }
    
    const { data, error } = await supabase
      .from('orders')
      .update({ status })
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  }
};

/**
 * API client for storage areas
 */
export const storageApi = {
  /**
   * Get all storage areas for a business
   * 
   * @param businessId - The business ID
   * @returns Promise with storage areas
   */
  getStorageAreas: async (businessId: string) => {
    if (!businessId) {
      throw new Error('Business ID is required');
    }
    
    const { data, error } = await supabase
      .from('storage_areas')
      .select('*')
      .eq('business_id', businessId)
      .order('name');
    
    if (error) throw error;
    return data;
  },
  
  /**
   * Get a single storage area by ID
   * 
   * @param id - The storage area ID
   * @returns Promise with the storage area
   */
  getStorageArea: async (id: string) => {
    if (!id) {
      throw new Error('Storage area ID is required');
    }
    
    const { data, error } = await supabase
      .from('storage_areas')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    return data;
  },
  
  /**
   * Create a new storage area
   * 
   * @param businessId - The business ID
   * @param storageArea - The storage area data
   * @returns Promise with the created storage area
   */
  createStorageArea: async (businessId: string, storageArea: any) => {
    if (!businessId) {
      throw new Error('Business ID is required');
    }
    
    if (!storageArea.name) {
      throw new Error('Storage area name is required');
    }
    
    const { data, error } = await supabase
      .from('storage_areas')
      .insert({
        business_id: businessId,
        ...storageArea
      })
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },
  
  /**
   * Update a storage area
   * 
   * @param id - The storage area ID
   * @param updates - The fields to update
   * @returns Promise with the updated storage area
   */
  updateStorageArea: async (id: string, updates: any) => {
    if (!id) {
      throw new Error('Storage area ID is required');
    }
    
    const { data, error } = await supabase
      .from('storage_areas')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },
  
  /**
   * Delete a storage area
   * 
   * @param id - The storage area ID
   * @returns Promise with success status
   */
  deleteStorageArea: async (id: string) => {
    if (!id) {
      throw new Error('Storage area ID is required');
    }
    
    const { error } = await supabase
      .from('storage_areas')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    return { success: true };
  }
};

export default {
  inventory: inventoryApi,
  suppliers: supplierApi,
  products: productApi,
  orders: orderApi,
  storage: storageApi
};