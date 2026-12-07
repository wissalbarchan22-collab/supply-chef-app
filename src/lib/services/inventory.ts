import { supabase } from '../../lib/supabase';
import { Database } from '../../types/supabase';
import { createLogger } from '../utils/logger';
import { NotificationService } from './notifications';

const logger = createLogger('InventoryService');

// ── All keg/serve columns fetched in every select ─────────────────────────────
const KEG_COLUMNS = 'sub_unit, pieces_per_packet, bottle_volume_cl, serve_size_cl, keg_volume_l, serve_size_cl_1, serve_size_cl_2';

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
  created_at?: string;
  updated_at?: string;
  image_url?: string;
  product_id?: string;
  par_level?: number;
  brand?: string;
  status?: string;
  minimum_order?: string;
  item_id?: string;
  storage_area_id?: string;
  barcode?: string;
  is_external?: boolean | null;
  supplier_id?: string;
  is_favorite?: boolean;
  notifications_enabled?: boolean;
  sub_unit?: string;
  pieces_per_packet?: number;

  // ── Bottle liquid-serving fields ───────────────────────────────────────────
  // bottle_volume_cl : volume of one bottle in cl (e.g. 75 for a 75cl wine)
  // serve_size_cl    : single serve size in cl (kept for bottle backward compat)
  bottle_volume_cl?: number | null;
  serve_size_cl?:    number | null;

  // ── Keg / fût pression fields ──────────────────────────────────────────────
  // keg_volume_l    : volume of one keg in liters (e.g. 30 for a 30L fût)
  // serve_size_cl_1 : primary glass size in cl   (e.g. 25 for a demi)
  // serve_size_cl_2 : secondary glass size in cl (e.g. 50 for a pinte) — optional
  keg_volume_l?:    number | null;
  serve_size_cl_1?: number | null;
  serve_size_cl_2?: number | null;
}

export interface WasteLog {
  id: string;
  item_id: string;
  quantity: number;
  value: number;
  type: 'expired' | 'spoilage';
  date: string;
}

export interface StockCount {
  id: string;
  item_id: string;
  quantity: number;
  counted_by?: string;
  counted_at: string;
  storage_area_id: string;
  metadata?: any;
}

export interface StorageArea {
  id: string;
  business_id: string;
  name: string;
  description?: string;
  created_at?: string;
}

export interface InventoryTransaction {
  id: string;
  business_id: string;
  item_id: string;
  quantity: number;
  transaction_type: 'purchase' | 'sale' | 'adjustment' | 'waste' | 'transfer';
  reference_id?: string;
  reference_type?: string;
  notes?: string;
  created_at?: string;
  created_by?: string;
}

// ── Float rounding helper ─────────────────────────────────────────────────────
function roundQuantity(v: number): number {
  if (!Number.isFinite(v)) return 0;
  const rounded = parseFloat(v.toPrecision(10));
  return Math.abs(rounded) < 1e-9 ? 0 : rounded;
}

export class InventoryService {

  static async getLowStockItems(businessId: string): Promise<InventoryItem[]> {
    try {
      const { data, error } = await supabase
        .from('inventory_items')
        .select('*')
        .eq('business_id', businessId)
        // @ts-ignore
        .filter('', 'quantity::lt::threshold')
        .order('category', { ascending: true });
      if (error) throw new Error(`Query failed: ${error.message}`);
      return (data || []) as InventoryItem[];
    } catch (error) {
      logger.error('InventoryService Error:', error as Error);
      throw new Error('Failed to fetch low stock items');
    }
  }

  static async getWasteLogs(businessId: string, startDate: Date, endDate: Date) {
    try {
      const { data, error } = await supabase
        .from('waste_logs')
        .select(`*, inventory_items(name, unit)`)
        .eq('business_id', businessId)
        .gte('date', startDate.toISOString())
        .lte('date', endDate.toISOString())
        .order('date', { ascending: false });
      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error fetching waste logs:', error as Error);
      throw error;
    }
  }

  static async getWasteSpend(businessId: string, startDate: Date, endDate: Date) {
    try {
      const { data, error } = await supabase
        .from('waste_logs')
        .select('date, value')
        .eq('business_id', businessId)
        .gte('date', startDate.toISOString())
        .lte('date', endDate.toISOString());
      if (error) throw error;
      const spendByDate = (data || []).reduce((acc: Record<string, number>, log) => {
        const date = new Date(log.date).toISOString().split('T')[0];
        acc[date] = (acc[date] || 0) + log.value;
        return acc;
      }, {});
      return Object.entries(spendByDate).map(([date, value]) => ({ date, totalCost: value }));
    } catch (error) {
      logger.error('Error calculating waste spend:', error as Error);
      throw error;
    }
  }

  static async getAllItems(businessId: string, storageAreaId?: string): Promise<InventoryItem[]> {
    try {
      let query = supabase
        .from('inventory_items')
        .select(`*, ${KEG_COLUMNS}`)
        .eq('business_id', businessId);
      if (storageAreaId) query = query.eq('storage_area_id', storageAreaId);
      const { data, error } = await query.order('name');
      if (error) throw error;
      return (data || []) as InventoryItem[];
    } catch (error) {
      logger.error('Error fetching all inventory items:', error as Error);
      throw error;
    }
  }

  static async getItemsByCategory(businessId: string, category: string, storageAreaId?: string): Promise<InventoryItem[]> {
    try {
      let query = supabase
        .from('inventory_items')
        .select(`*, ${KEG_COLUMNS}`)
        .eq('business_id', businessId)
        .eq('category', category);
      if (storageAreaId) query = query.eq('storage_area_id', storageAreaId);
      const { data, error } = await query.order('name');
      if (error) throw error;
      return (data || []) as InventoryItem[];
    } catch (error) {
      logger.error('Error fetching inventory items by category:', error as Error);
      throw error;
    }
  }

  static async getInventoryCategoriesByStorageArea(businessId: string, storageAreaId: string): Promise<string[]> {
    try {
      const { data, error } = await supabase
        .from('inventory_items')
        .select('category')
        .eq('business_id', businessId)
        .eq('storage_area_id', storageAreaId)
        .neq('category', '')
        .order('category', { ascending: true });
      if (error) throw error;
      return data ? [...new Set(data.map(item => item.category))] as string[] : [];
    } catch (error) {
      logger.error('Error fetching inventory categories by storage area:', error as Error);
      throw error;
    }
  }

  static async getItem(itemId: string): Promise<InventoryItem | null> {
    try {
      const { data, error } = await supabase
        .from('inventory_items')
        .select(`*, ${KEG_COLUMNS}`)
        .eq('id', itemId)
        .single();
      if (error) throw error;
      return data as InventoryItem;
    } catch (error) {
      logger.error('Error fetching inventory item:', error as Error);
      throw error;
    }
  }

  static async createItem(item: Omit<InventoryItem, 'id' | 'created_at' | 'updated_at'>): Promise<InventoryItem> {
    try {
      if (!item.business_id) throw new Error('Business ID is required');
      if (!item.storage_area_id) {
        const storageArea = await this.getOrCreateDefaultStorageArea(item.business_id);
        item.storage_area_id = storageArea.id;
      }
      const { data, error } = await supabase.from('inventory_items').insert(item).select().single();
      if (error) throw error;
      return data as InventoryItem;
    } catch (error) {
      logger.error('Error creating inventory item:', error as Error);
      throw error;
    }
  }

  static async updateItem(itemId: string, updates: Partial<InventoryItem>): Promise<InventoryItem> {
    try {
      const sanitized = { ...updates };
      if (typeof sanitized.quantity === 'number') {
        sanitized.quantity = roundQuantity(sanitized.quantity);
      }
      const { data, error } = await supabase
        .from('inventory_items')
        .update(sanitized)
        .eq('id', itemId)
        .select()
        .single();
      if (error) throw error;
      return data as InventoryItem;
    } catch (error) {
      logger.error('Error updating inventory item:', error as Error);
      throw error;
    }
  }

  static async deleteItem(itemId: string) {
    try {
      const [stockCountsResult, wasteLogsResult] = await Promise.all([
        supabase.from('stock_counts').select('id').eq('item_id', itemId).limit(1),
        supabase.from('waste_logs').select('id').eq('item_id', itemId).limit(1),
      ]);
      if (stockCountsResult.data?.length || wasteLogsResult.data?.length) {
        throw new Error('Cannot delete item with existing stock counts or waste logs');
      }
      const { error } = await supabase.from('inventory_items').delete().eq('id', itemId);
      if (error) throw error;
      return { success: true };
    } catch (error) {
      logger.error('Error deleting inventory item:', error as Error);
      throw error;
    }
  }

  static async logWaste(businessId: string, itemId: string, quantity: number, value: number, type: 'expired' | 'spoilage') {
    try {
      const { data: item, error: itemError } = await supabase
        .from('inventory_items')
        .select('quantity, name, unit, notifications_enabled')
        .eq('id', itemId)
        .single();
      if (itemError) throw itemError;
      if (item.quantity < quantity) {
        throw new Error(`Quantité insuffisante. Disponible : ${item.quantity}, Demandé : ${quantity}`);
      }
      const { data, error } = await supabase
        .from('waste_logs')
        .insert({ business_id: businessId, item_id: itemId, quantity, value, type, date: new Date().toISOString() })
        .select().single();
      if (error) throw error;
      if (item.notifications_enabled !== false) {
        this._fireWasteNotification(businessId, itemId, item, quantity, type)
          .catch(e => logger.error('_fireWasteNotification failed:', e));
      }
      return data;
    } catch (error) {
      logger.error('Error logging waste:', error as Error);
      throw error;
    }
  }

  private static async _fireWasteNotification(businessId: string, itemId: string, item: { name: string; unit: string }, quantity: number, wasteType: 'expired' | 'spoilage') {
    const { data: biz } = await supabase.from('businesses').select('user_id').eq('id', businessId).single();
    if (!biz?.user_id) return;
    const notifType = wasteType === 'spoilage' ? 'spoilage_alert' : 'waste_logged';
    await NotificationService.notifyWaste(
      { business_id: businessId, user_id: biz.user_id },
      notifType,
      { itemName: item.name, wasteAmount: quantity, unit: item.unit },
      itemId,
    );
  }

  static async recordStockCount(businessId: string, itemId: string, quantity: number, storageAreaId: string, countedBy?: string, metadata?: any) {
    try {
      if (countedBy) {
        const { data: member, error: memberError } = await supabase
          .from('team_members').select('id, business_id, status')
          .eq('id', countedBy).eq('business_id', businessId).eq('status', 'accepted').maybeSingle();
        if (memberError) throw new Error(`Error validating team member ID: ${memberError.message}`);
        if (!member)     throw new Error(`Invalid or inactive team member ID: ${countedBy}`);
      }
      const cleanQuantity = roundQuantity(quantity);
      const { error: updateError } = await supabase
        .from('inventory_items').update({ quantity: cleanQuantity })
        .eq('id', itemId).eq('storage_area_id', storageAreaId).eq('business_id', businessId);
      if (updateError) { logger.error('Error updating inventory item quantity for stock count:', updateError); throw updateError; }
      const stockCountData: Database['public']['Tables']['stock_counts']['Insert'] = {
        business_id: businessId, item_id: itemId, quantity: cleanQuantity,
        storage_area_id: storageAreaId, counted_by: countedBy,
        counted_at: new Date().toISOString(), metadata,
      };
      const { data, error } = await supabase.from('stock_counts').insert(stockCountData).select().single();
      if (error) throw error;
      logger.info(`Recorded stock count for item ${itemId} in storage area ${storageAreaId}`);
      return data;
    } catch (error) {
      logger.error('Error recording stock count:', error as Error);
      throw error;
    }
  }

  static async getStockCountHistory(businessId: string, itemId?: string, startDate?: Date, endDate?: Date) {
    try {
      let query = supabase
        .from('stock_counts')
        .select(`*, inventory_items(name, unit, ${KEG_COLUMNS}), team_members(id, name)`)
        .eq('business_id', businessId);
      if (itemId)    query = query.eq('item_id', itemId);
      if (startDate) query = query.gte('counted_at', startDate.toISOString());
      if (endDate)   query = query.lte('counted_at', endDate.toISOString());
      const { data, error } = await query.order('counted_at', { ascending: false });
      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error fetching stock count history:', error as Error);
      throw error;
    }
  }

  static async getOrCreateDefaultStorageArea(businessId: string): Promise<StorageArea> {
    try {
      const { data: existingAreas, error: findError } = await supabase
        .from('storage_areas').select('*').eq('business_id', businessId).eq('name', 'Uncategorized').maybeSingle();
      if (findError) throw findError;
      if (existingAreas) return existingAreas;
      const { data: newArea, error: createError } = await supabase
        .from('storage_areas')
        .insert({ business_id: businessId, name: 'Uncategorized', description: 'Default storage area for uncategorized items' })
        .select().single();
      if (createError) throw createError;
      return newArea;
    } catch (error) {
      logger.error('Error getting or creating default storage area:', error as Error);
      throw error;
    }
  }

  static async getStorageAreas(businessId: string) {
    try {
      const { data, error } = await supabase.from('storage_areas').select('*').eq('business_id', businessId).order('name');
      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error fetching storage areas:', error as Error);
      throw error;
    }
  }

  static async createStorageArea(businessId: string, name: string, description?: string) {
    try {
      const { data, error } = await supabase.from('storage_areas').insert({ business_id: businessId, name, description }).select().single();
      if (error) throw error;
      return data;
    } catch (error) {
      logger.error('Error creating storage area:', error as Error);
      throw error;
    }
  }

  static async updateStorageArea(storageAreaId: string, updates: Partial<StorageArea>) {
    try {
      const { data, error } = await supabase.from('storage_areas').update(updates).eq('id', storageAreaId).select().single();
      if (error) throw error;
      return data;
    } catch (error) {
      logger.error('Error updating storage area:', error as Error);
      throw error;
    }
  }

  static async deleteStorageArea(storageAreaId: string, newStorageAreaId?: string) {
    try {
      if (newStorageAreaId) {
        const { error: moveError } = await supabase.from('inventory_items').update({ storage_area_id: newStorageAreaId }).eq('storage_area_id', storageAreaId);
        if (moveError) throw moveError;
      }
      const { error } = await supabase.from('storage_areas').delete().eq('id', storageAreaId);
      if (error) throw error;
      return { success: true };
    } catch (error) {
      logger.error('Error deleting storage area:', error as Error);
      throw error;
    }
  }

  static async findOrCreateInventoryItem(businessId: string, productData: Partial<InventoryItem>): Promise<InventoryItem> {
    try {
      let query = supabase.from('inventory_items').select('*').eq('business_id', businessId).eq('name', productData.name);
      if (productData.id) query = query.or(`id.eq.${productData.id},item_id.eq.${productData.id}`);
      const { data: existingItems, error: findError } = await query.maybeSingle();
      if (findError) throw findError;
      if (existingItems) return existingItems as InventoryItem;
      const storageArea = await this.getOrCreateDefaultStorageArea(businessId);
      const { data: newItem, error: createError } = await supabase
        .from('inventory_items')
        .insert({ ...productData, business_id: businessId, quantity: 0, threshold: productData.par_level || 5, category: productData.category || 'Uncategorized', status: 'available', storage_area_id: storageArea.id, item_id: productData.id })
        .select().single();
      if (createError) throw createError;
      logger.info(`Created new inventory item for product ${productData.name}`);
      return newItem as InventoryItem;
    } catch (error) {
      logger.error('Error finding or creating inventory item:', error as Error);
      throw error;
    }
  }

  static async updateInventoryFromOrder(orderId: string) {
    logger.info(`Attempting to update inventory for order: ${orderId}`);
    try {
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .select('id, business_id, status, order_items(id, product_id, quantity)')
        .eq('id', orderId)
        .single();
      if (orderError) throw orderError;
      if (order.status !== 'delivered') {
        logger.info(`Order ${orderId} is not delivered (status: ${order.status}), skipping inventory update`);
        return { success: false, message: 'Order is not delivered' };
      }
      for (const item of order.order_items) {
        const { data: inventoryItem, error: itemError } = await supabase
          .from('inventory_items')
          .select('id, quantity, unit, sub_unit, pieces_per_packet, storage_area_id')
          .eq('business_id', order.business_id)
          .eq('item_id', item.product_id)
          .maybeSingle();
        if (itemError || !inventoryItem) {
          logger.error(`No inventory item found for catalog product ${item.product_id}:`, itemError);
          continue;
        }
        const newQuantity = roundQuantity(inventoryItem.quantity + item.quantity);
        const { error: updateError } = await supabase
          .from('inventory_items').update({ quantity: newQuantity }).eq('id', inventoryItem.id);
        if (updateError) { logger.error(`Error updating inventory for item ${inventoryItem.id}:`, updateError); continue; }
        logger.info(`Updated inventory for item ${inventoryItem.id}: ${inventoryItem.quantity} → ${newQuantity} ${inventoryItem.unit} (+${item.quantity} from order)`);
        await this.recordInventoryTransaction(order.business_id, inventoryItem.id, item.quantity, 'purchase', orderId, 'order', 'Order delivery');
      }
      logger.info(`Inventory update process completed for order ${orderId}`);
      return { success: true };
    } catch (error) {
      logger.error(`Error updating inventory from order ${orderId}:`, error as Error);
      throw error;
    }
  }

  static async recordInventoryTransaction(businessId: string, itemId: string, quantity: number, transactionType: 'purchase' | 'sale' | 'adjustment' | 'waste' | 'transfer', referenceId?: string, referenceType?: string, notes?: string, createdBy?: string) {
    logger.info(`Attempting to record inventory transaction for business ${businessId}, item ${itemId}, quantity ${quantity}, type ${transactionType}`);
    try {
      const { data, error } = await supabase
        .from('inventory_transactions')
        .insert({ business_id: businessId, item_id: itemId, quantity, transaction_type: transactionType, reference_id: referenceId, reference_type: referenceType, notes, created_by: createdBy })
        .select().single();
      if (error) { logger.error(`Error inserting inventory transaction for item ${itemId}:`, error); throw error; }
      logger.info(`Successfully recorded inventory transaction with ID: ${data.id}`);
      return data;
    } catch (error) {
      logger.error('Error recording inventory transaction:', error as Error);
      throw error;
    }
  }

  static async getInventoryTransactions(businessId: string, itemId?: string, transactionType?: string, startDate?: Date, endDate?: Date, limit: number = 50) {
    try {
      let query = supabase
        .from('inventory_transactions')
        .select(`*, inventory_items(name, unit), team_members(name)`)
        .eq('business_id', businessId);
      if (itemId)          query = query.eq('item_id', itemId);
      if (transactionType) query = query.eq('transaction_type', transactionType);
      if (startDate)       query = query.gte('created_at', startDate.toISOString());
      if (endDate)         query = query.lte('created_at', endDate.toISOString());
      const { data, error } = await query.order('created_at', { ascending: false }).limit(limit);
      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error fetching inventory transactions:', error as Error);
      throw error;
    }
  }

  static subscribeToInventoryChanges(businessId: string, onUpdate: (payload: any) => void) {
    const subscription = supabase.channel('inventory_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inventory_items', filter: `business_id=eq.${businessId}` }, onUpdate)
      .subscribe();
    return { unsubscribe: () => subscription.unsubscribe() };
  }

  static subscribeToWasteChanges(businessId: string, onUpdate: (payload: any) => void) {
    const subscription = supabase.channel('waste_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'waste_logs', filter: `business_id=eq.${businessId}` }, onUpdate)
      .subscribe();
    return { unsubscribe: () => subscription.unsubscribe() };
  }

  static subscribeToStockCountChanges(businessId: string, onUpdate: (payload: any) => void) {
    const subscription = supabase.channel('stock_count_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stock_counts', filter: `business_id=eq.${businessId}` }, onUpdate)
      .subscribe();
    return { unsubscribe: () => subscription.unsubscribe() };
  }

  static subscribeToInventoryTransactions(businessId: string, onUpdate: (payload: any) => void) {
    const subscription = supabase.channel('inventory_transaction_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inventory_transactions', filter: `business_id=eq.${businessId}` }, onUpdate)
      .subscribe();
    return { unsubscribe: () => subscription.unsubscribe() };
  }
}