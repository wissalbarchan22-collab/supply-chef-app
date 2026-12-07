import { supabase } from '../supabase';
import { createLogger } from '../utils/logger';
import React from 'react';
import { getCategoryEmoji } from '../utils/constants';

const logger = createLogger('SupplierService');

export interface Supplier {
  id: string;
  name: string;
  logo: string;
  description: string;
  city: string;
  cutoff_time: string;
  category: string;
  business_id: string;
  is_internal: boolean;
  created_at: string;
  contact_email?: string;
  contact_phone?: string;
  preferred_contact?: string;
  status: string;
}

export class SupplierService {

  static async getSupplierByBusinessId(businessId: string): Promise<Supplier | null> {
    if (!businessId) {
      logger.warn('getSupplierByBusinessId called without a businessId');
      return null;
    }
    try {
      const { data, error } = await supabase
        .from('suppliers')
        .select('*')
        .eq('business_id', businessId)
        .limit(1);
      if (error) throw error;
      return data && data.length > 0 ? data[0] : null;
    } catch (error) {
      logger.error(`Error fetching supplier by business ID: ${businessId}`, error as Error);
      throw error;
    }
  }

  static async getAllSuppliers(businessId: string) {
    try {
      const { data, error } = await supabase
        .from('suppliers')
        .select('*')
        .or(`business_id.eq.${businessId},is_internal.eq.true`)
        .eq('status', 'active')
        .order('name');
      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error fetching all suppliers:', error as Error);
      throw error;
    }
  }

  static async getSuppliersForBusiness(businessId: string) {
    try {
      const { data, error } = await supabase
        .from('suppliers')
        .select('*')
        .or(`is_internal.eq.true,business_id.eq.${businessId}`)
        .eq('status', 'active')
        .order('name');
      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error fetching suppliers for business:', error as Error);
      throw error;
    }
  }

  static async getSuppliersByCategory(businessId: string, category: string) {
    if (!businessId) { throw new Error('Business ID is required'); }
    if (!category) { throw new Error('Category is required'); }
    try {
      const { data, error } = await supabase
        .from('suppliers')
        .select('*')
        .eq('category', category)
        .eq('status', 'active')
        .or(`business_id.eq.${businessId},is_internal.eq.true`);
      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error fetching suppliers by category:', error as Error);
      throw error;
    }
  }

  static async getSupplier(id: string): Promise<Supplier | null> {
    if (!id) { throw new Error('Supplier ID is required'); }
    try {
      // Use limit(1) to prevent crashing on duplicate rows for the same ID.
      const { data, error } = await supabase.from('suppliers').select('*').eq('id', id).limit(1);
      if (error) throw error;
      return data && data.length > 0 ? data[0] : null;
    } catch (error) {
      logger.error('Error fetching supplier:', error as Error);
      throw error;
    }
  }

  static async addInternalSupplier(supplier: Partial<Supplier>) {
    if (!supplier.business_id) { throw new Error('Business ID is required'); }
    if (!supplier.name) { throw new Error('Supplier name is required'); }
    if (!supplier.category) { throw new Error('Supplier category is required'); }
    try {
      const { data, error } = await supabase.from('suppliers').insert([{ ...supplier }]).select().single();
      if (error) throw error;
      return data;
    } catch (error) {
      logger.error('Error adding internal supplier:', error as Error);
      throw error;
    }
  }

  static async addExternalSupplier(businessId: string, supplier: any) {
    if (!businessId) { throw new Error('Business ID is required'); }
    if (!supplier.name) { throw new Error('Supplier name is required'); }
    if (!supplier.category) { throw new Error('Supplier category is required'); }
    try {
      const { data, error } = await supabase.from('suppliers').insert([{...supplier, business_id: businessId, is_internal: false, status: 'active'}]).select().single();
      if (error) throw error;
      return data;
    } catch (error) {
      logger.error('Error adding external supplier:', error as Error);
      throw error;
    }
  }

  static async updateSupplier(id: string, updates: Partial<Supplier>) {
    if (!id) { throw new Error('Supplier ID is required'); }
    try {
      const { data, error } = await supabase.from('suppliers').update(updates).eq('id', id).select().single();
      if (error) throw error;
      return data;
    } catch (error) {
      logger.error('Error updating supplier:', error as Error);
      throw error;
    }
  }

  static async deleteSupplier(id: string) {
    if (!id) { throw new Error('Supplier ID is required'); }
    try {
      const { data: orders, error: ordersError } = await supabase.from('orders').select('id').eq('supplier_id', id).limit(1);
      if (ordersError) throw ordersError;
      if (orders && orders.length > 0) { throw new Error('Cannot delete supplier with existing orders'); }
      const { error } = await supabase.from('suppliers').delete().eq('id', id);
      if (error) throw error;
      return { success: true };
    } catch (error) {
      logger.error('Error deleting supplier:', error as Error);
      throw error;
    }
  }

  static async searchSuppliers(businessId: string, query: string) {
    if (!businessId) { throw new Error('Business ID is required'); }
    try {
      const { data, error } = await supabase.from('suppliers').select('*').or(`business_id.eq.${businessId},is_internal.eq.true`).eq('status', 'active').ilike('name', `%${query}%`);
      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error searching suppliers:', error as Error);
      throw error;
    }
  }

  static async getSupplierCategories(businessId: string) {
    if (!businessId) { throw new Error('Business ID is required'); }
    try {
      const { data, error } = await supabase.from('suppliers').select('category').or(`business_id.eq.${businessId},is_internal.eq.true`).eq('status', 'active');
      if (error) throw error;
      const categories = [...new Set(data.map(s => s.category))];
      return categories;
    } catch (error) {
      logger.error('Error fetching supplier categories:', error as Error);
      throw error;
    }
  }

  static subscribeToSupplierChanges(businessId: string, onUpdate: (payload: any) => void) {
    if (!businessId) { throw new Error('Business ID is required'); }
    const subscription = supabase.channel('supplier_changes').on('postgres_changes', { event: '*', schema: 'public', table: 'suppliers', filter: `business_id=eq.${businessId}` }, onUpdate).subscribe();
    return { unsubscribe: () => subscription.unsubscribe() };
  }

  static async setWhatsAppPreferences(businessId: string, supplierId: string, preferences: any) {
    if (!businessId) { throw new Error('Business ID is required'); }
    if (!supplierId) { throw new Error('Supplier ID is required'); }
    if (!preferences.whatsapp_phone) { throw new Error('WhatsApp phone number is required'); }
    try {
      const { data: existing, error: checkError } = await supabase.from('external_supplier_preferences').select('id').eq('business_id', businessId).eq('supplier_id', supplierId).maybeSingle();
      if (checkError) throw checkError;
      if (existing) {
        const { data, error } = await supabase.from('external_supplier_preferences').update(preferences).eq('id', existing.id).select().single();
        if (error) throw error;
        return data;
      } else {
        const { data, error } = await supabase.from('external_supplier_preferences').insert({ business_id: businessId, supplier_id: supplierId, ...preferences }).select().single();
        if (error) throw error;
        return data;
      }
    } catch (error) {
      logger.error('Error setting WhatsApp preferences:', error as Error);
      throw error;
    }
  }

  static async getWhatsAppPreferences(businessId: string, supplierId: string) {
    if (!businessId) { throw new Error('Business ID is required'); }
    if (!supplierId) { throw new Error('Supplier ID is required'); }
    try {
      const { data, error } = await supabase.from('external_supplier_preferences').select('*').eq('business_id', businessId).eq('supplier_id', supplierId).maybeSingle();
      if (error && error.code !== 'PGRST116') throw error;
      return data;
    } catch (error) {
      logger.error('Error getting WhatsApp preferences:', error as Error);
      throw error;
    }
  }
}


// --- NEW, SEPARATE FUNCTIONALITY FOR THE SUPPLIER PROFILE PAGE ---

export interface SupplierProfile {
    id: string;
    name: string;
    description: string;
    heroImage: string;
    logo: React.ReactNode | string;
    location: string;
    cutoffTime: string;
    contactInfo: any;
    minimumOrder: number;
    deliveryFee: number;
    deliverySchedule: any[];
    categories: any[];
}

export const getSupplierProfile = async (supplierId: string, businessId: string): Promise<SupplierProfile> => {
    logger.info(`Fetching full profile for: ${supplierId}`);

    // Use limit(1) to safely handle cases where an ID might match multiple rows
    const { data: results, error: supplierError } = await supabase
        .from('suppliers')
        .select('*')
        .or(`id.eq.${supplierId},business_id.eq.${supplierId}`)
        .limit(1);

    if (supplierError) {
        logger.error(`Error fetching supplier profile from DB: ${supplierId}`, supplierError);
        throw supplierError;
    }

    const supplier = results && results.length > 0 ? results[0] : null;

    if (!supplier) {
        throw new Error(`Supplier not found or you do not have permission to view it.`);
    }

    const { data: items, error: itemsError } = await supabase
        .from('items')
        .select('category')
        .eq('supplier_id', supplier.id);

    if (itemsError) {
        logger.error(`Error fetching items for supplier: ${supplier.id}`, itemsError);
    }

    const uniqueCategoryNames = [...new Set(items?.map(item => item.category) || [])];
    const productCategories = uniqueCategoryNames.map(name => ({
        name,
        icon: getCategoryEmoji(name),
    }));

    const ALL_WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const deliverySchedule = ALL_WEEK_DAYS.map(day => ({
        day,
        time: supplier.cutoff_time || "",
        active: supplier.delivery_days?.includes(day) ?? false,
    }));

    return {
        id: supplier.id,
        name: supplier.name,
        description: supplier.description || 'This supplier has not provided a description yet.',
        heroImage: supplier.banner_url || 'https://images.unsplash.com/photo-1517048676732-d65bc937f952?w=1400&q=85',
        logo: supplier.logo || 'FarmLogo',
        location: supplier.city || 'Location not specified',
        cutoffTime: supplier.cutoff_time || 'Not set',
        contactInfo: {
            email: supplier.contact_email || 'No email provided',
            phone: supplier.contact_phone || 'No phone provided',
            website: supplier.website_url || 'No website provided',
            address: supplier.city || 'No address provided'
        },
        minimumOrder: supplier.min_order_amount || 0,
        deliveryFee: supplier.delivery_fee || 0,
        deliverySchedule, 
        categories: productCategories,
    };
};
