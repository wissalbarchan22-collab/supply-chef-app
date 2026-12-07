import { supabase } from '../supabase';

/**
 * Base service with common CRUD operations
 */
class BaseService<T> {
  protected tableName: string;
  
  constructor(tableName: string) {
    this.tableName = tableName;
  }
  
  /**
   * Get all records
   * 
   * @param filters - Optional filter parameters
   * @returns Promise with records
   */
  async getAll(filters: Record<string, any> = {}) {
    let query = supabase.from(this.tableName).select('*');
    
    // Apply filters
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        query = query.eq(key, value);
      }
    });
    
    const { data, error } = await query;
    
    if (error) throw error;
    return data as T[];
  }
  
  /**
   * Get a record by ID
   * 
   * @param id - The record ID
   * @returns Promise with the record
   */
  async getById(id: string) {
    if (!id) {
      throw new Error('ID is required');
    }
    
    const { data, error } = await supabase
      .from(this.tableName)
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    return data as T;
  }
  
  /**
   * Create a new record
   * 
   * @param record - The record data
   * @returns Promise with the created record
   */
  async create(record: Partial<T>) {
    const { data, error } = await supabase
      .from(this.tableName)
      .insert(record)
      .select()
      .single();
    
    if (error) throw error;
    return data as T;
  }
  
  /**
   * Update a record
   * 
   * @param id - The record ID
   * @param updates - The fields to update
   * 
   * @returns Promise with the updated record
   */
  async update(id: string, updates: Partial<T>) {
    if (!id) {
      throw new Error('ID is required');
    }
    
    const { data, error } = await supabase
      .from(this.tableName)
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    return data as T;
  }
  
  /**
   * Delete a record
   * 
   * @param id - The record ID
   * 
   * @returns Promise with success status
   */
  async delete(id: string) {
    if (!id) {
      throw new Error('ID is required');
    }
    
    const { error } = await supabase
      .from(this.tableName)
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    return { success: true };
  }
}

/**
 * Supplier interface
 */
export interface Supplier {
  id: string;
  name: string;
  logo?: string;
  description?: string;
  city?: string;
  cutoff_time?: string;
  category: string;
  business_id?: string;
  is_internal: boolean;
  contact_email?: string;
  contact_phone?: string;
  preferred_contact?: string;
  status: string;
  created_at?: string;
}

/**
 * Supplier service
 */
export class SupplierService extends BaseService<Supplier> {
  constructor() {
    super('suppliers');
  }
  
  /**
   * Get suppliers by category
   * 
   * @param businessId - The business ID
   * @param category - The category
   * @returns Promise with suppliers
   */
  async getByCategory(businessId: string, category: string) {
    if (!businessId) {
      throw new Error('Business ID is required');
    }
    
    if (!category) {
      throw new Error('Category is required');
    }
    
    const { data, error } = await supabase
      .from(this.tableName)
      .select('*')
      .eq('category', category)
      .eq('status', 'active')
      .or(`business_id.eq.${businessId},is_internal.eq.false`);
    
    if (error) throw error;
    return data as Supplier[];
  }
  
  /**
   * Search suppliers
   * 
   * @param businessId - The business ID
   * @param query - The search query
   * @returns Promise with suppliers
   */
  async search(businessId: string, query: string) {
    if (!businessId) {
      throw new Error('Business ID is required');
    }
    
    const { data, error } = await supabase
      .from(this.tableName)
      .select('*')
      .eq('status', 'active')
      .or(`business_id.eq.${businessId},is_internal.eq.false`)
      .ilike('name', `%${query}%`);
    
    if (error) throw error;
    return data as Supplier[];
  }
  
  /**
   * Create a new internal supplier
   * 
   * @param businessId - The business ID
   * @param supplier - The supplier data
   * @returns Promise with the created supplier
   */
  async createInternal(businessId: string, supplier: Partial<Supplier>) {
    if (!businessId) {
      throw new Error('Business ID is required');
    }
    
    if (!supplier.name) {
      throw new Error('Supplier name is required');
    }
    
    if (!supplier.category) {
      throw new Error('Supplier category is required');
    }
    
    return this.create({
      ...supplier,
      business_id: businessId,
      is_internal: true,
      status: 'active'
    });
  }
}

/**
 * Product interface
 */
export interface Product {
  id: string;
  name: string;
  description?: string;
  unit: string;
  price: number;
  category?: string;
  image?: string;
  brand?: string;
  status?: string;
  minimum_order?: string;
  is_external: boolean;
  restaurant_id?: string;
  supplier_id: string;
  created_at?: string;
  updated_at?: string;
}

/**
 * Product service
 */
export class ProductService extends BaseService<Product> {
  constructor() {
    super('items');
  }
  
  /**
   * Get products by supplier
   * 
   * @param supplierId - The supplier ID
   * @returns Promise with products
   */
  async getBySupplier(supplierId: string) {
    if (typeof supplierId !== 'string') {
        console.error('Invalid supplierId: Expected a string, but received', supplierId);
        return []; 
    }

    if (!supplierId) {
      throw new Error('Supplier ID is required');
    }
    
    const { data, error } = await supabase
      .from(this.tableName)
      .select('*')
      .eq('supplier_id', supplierId);
    
    if (error) throw error;
    return data as Product[];
  }
  
  /**
   * Get products by category
   * 
   * @param category - The category
   * @returns Promise with products
   */
  async getByCategory(category: string) {
    if (!category) {
      throw new Error('Category is required');
    }
    
    const { data, error } = await supabase
      .from(this.tableName)
      .select('*')
      .eq('category', category);
    
    if (error) throw error;
    return data as Product[];
  }
  
  /**
   * Create a new external product
   * 
   * @param businessId - The business ID
   * @param supplierId - The supplier ID
   * @param product - The product data
   * @returns Promise with the created product
   */
  async createExternal(businessId: string, supplierId: string, product: Partial<Product>) {
    if (!businessId) {
      throw new Error('Business ID is required');
    }
    
    if (!supplierId) {
      throw new Error('Supplier ID is required');
    }
    
    if (!product.name || !product.unit || product.price === undefined) {
      throw new Error('Name, unit, and price are required');
    }
    
    return this.create({
      ...product,
      restaurant_id: businessId,
      supplier_id: supplierId,
      is_external: true,
      status: product.status || 'available'
    });
  }
}

/**
 * Order interface
 */
export interface Order {
  id: string;
  business_id: string;
  supplier_id: string;
  status: string;
  delivery_date: string;
  delivery_time: string;
  subtotal: number;
  vat: number;
  total: number;
  note?: string;
  created_at?: string;
}

/**
 * Order service
 */
export class OrderService extends BaseService<Order> {
  constructor() {
    super('orders');
  }
  
  /**
   * Get orders by business
   * 
   * @param businessId - The business ID
   * @param status - Optional status filter
   * @returns Promise with orders
   */
  async getByBusiness(businessId: string, status?: string) {
    if (!businessId) {
      throw new Error('Business ID is required');
    }
    
    let query = supabase
      .from(this.tableName)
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
    
    if (status) {
      query = query.eq('status', status);
    }
    
    query = query.order('created_at', { ascending: false });
    
    const { data, error } = await query;
    
    if (error) throw error;
    return data;
  }
  
  /**
   * Get orders by supplier
   * 
   * @param supplierId - The supplier ID
   * @param status - Optional status filter
   * 
eturns Promise with orders
   */
  async getBySupplier(supplierId: string, status?: string) {
    if (!supplierId) {
      throw new Error('Supplier ID is required');
    }
    
    let query = supabase
      .from(this.tableName)
      .select(`
        *,
        businesses (
          id,
          name
        ),
        order_items (
          id,
          product_id,
          quantity,
          unit_price,
          total_price
        )
      `)
      .eq('supplier_id', supplierId);
    
    if (status) {
      query = query.eq('status', status);
    }
    
    query = query.order('created_at', { ascending: false });
    
    const { data, error } = await query;
    
    if (error) throw error;
    return data;
  }
  
  /**
   * Create a new order
   * 
   * @param businessId - The business ID
   * @param supplierId - The supplier ID
   * @param order - The order data
   * @returns Promise with the created order
   */
  async createOrder(businessId: string, supplierId: string, order: any) {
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
  }
  
  /**
   * Update an order's status
   * 
   * @param id - The order ID
   * @param status - The new status
   * @returns Promise with the updated order
   */
  async updateStatus(id: string, status: string) {
    if (!id) {
      throw new Error('Order ID is required');
    }
    
    if (!status) {
      throw new Error('Status is required');
    }
    
    return this.update(id, { status });
  }
}

/**
 * Inventory item interface
 */
export interface InventoryItem {
  id: string;
  business_id: string;
  name: string;
  quantity: number;
  unit: string;
  threshold: number;
  end_date?: string;
  value: number;
  category: string;
  image?: string;
  product_id?: string;
  par_level?: number;
  brand?: string;
  status?: string;
  minimum_order?: string;
  item_id?: string;
  created_at?: string;
  updated_at?: string;
}

/**
 * Inventory service
 */
export class InventoryService extends BaseService<InventoryItem> {
  constructor() {
    super('inventory_items');
  }
  
  /**
   * Get low stock items
   * 
   * @param businessId - The business ID
   * @returns Promise with low stock items
   */
  async getLowStockItems(businessId: string) {
    if (typeof businessId !== 'string') {
        console.error('Invalid businessId: Expected a string, but received', businessId);
        return [];
    }

    if (!businessId) {
      throw new Error('Business ID is required');
    }
    
    const { data, error } = await supabase
      .from(this.tableName)
      .select('*')
      .eq('business_id', businessId)
      // @ts-ignore - Suppress TypeScript error for raw filter syntax
      .filter('', 'quantity::lt::threshold') // Using raw filter string for column comparison
      .order('category');
    
    if (error) throw error;
    return data as InventoryItem[];
  }
  
  /**
   * Get items by category
   * 
   * @param businessId - The business ID
   * @param category - The category
   * @returns Promise with items
   */
  async getByCategory(businessId: string, category: string) {
    if (typeof businessId !== 'string') {
        console.error('Invalid businessId: Expected a string, but received', businessId);
        return [];
    }

    if (!businessId) {
      throw new Error('Business ID is required');
    }
    
    if (!category) {
      throw new Error('Category is required');
    }
    
    const { data, error } = await supabase
      .from(this.tableName)
      .select('*')
      .eq('business_id', businessId)
      .eq('category', category)
      .order('name');
    
    if (error) throw error;
    return data as InventoryItem[];
  }
  
  /**
   * Update item quantity
   * 
   * @param id - The item ID
   * @param quantity - The new quantity
   * @returns Promise with the updated item
   */
  async updateQuantity(id: string, quantity: number) {
    if (!id) {
      throw new Error('Item ID is required');
    }
    
    if (quantity < 0) {
      throw new Error('Quantity cannot be negative');
    }
    
    return this.update(id, { quantity });
  }
}

// Export service instances
export const supplierService = new SupplierService();
export const productService = new ProductService();
export const orderService = new OrderService();
export const inventoryService = new InventoryService();
