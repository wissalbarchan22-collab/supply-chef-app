import { supabase } from '../../utils/supabase';
import { createLogger } from '../utils/logger';

const logger = createLogger('InventoryReportsService');

export interface InventoryValueReport {
  totalValue: number;
  valueByCategory: {
    category: string;
    value: number;
    percentage: number;
  }[];
  valueByStorageArea: {
    storageArea: string;
    value: number;
    percentage: number;
  }[];
}

export interface InventoryMovementReport {
  period: string;
  movements: {
    date: string;
    incoming: number;
    outgoing: number;
    net: number;
  }[];
  totals: {
    incoming: number;
    outgoing: number;
    net: number;
  };
}

export interface LowStockReport {
  items: {
    id: string;
    name: string;
    category: string;
    currentStock: number;
    threshold: number;
    deficit: number;
    unit: string;
    value: number;
    lastRestocked: string | null;
  }[];
  totalItems: number;
  totalValue: number;
}

export interface WasteReport {
  period: string;
  wasteByType: {
    type: string;
    quantity: number;
    value: number;
    percentage: number;
  }[];
  wasteByCategory: {
    category: string;
    quantity: number;
    value: number;
    percentage: number;
  }[];
  totalWaste: number;
  totalValue: number;
}

export class InventoryReportsService {
  /**
   * Get inventory value report
   */
  static async getInventoryValueReport(businessId: string): Promise<InventoryValueReport> {
    try {
      // Get all inventory items with their value
      const { data: items, error } = await supabase
        .from('inventory_items')
        .select(`
          id,
          name,
          quantity,
          value,
          category,
          storage_area_id,
          storage_areas (
            name
          )
        `)
        .eq('business_id', businessId);

      if (error) throw error;

      // Calculate total value
      const totalValue = items?.reduce((sum, item) => sum + (item.quantity * item.value), 0) || 0;

      // Group by category
      const categoryMap = new Map<string, number>();
      items?.forEach(item => {
        const category = item.category || 'Uncategorized';
        const itemValue = item.quantity * item.value;
        categoryMap.set(category, (categoryMap.get(category) || 0) + itemValue);
      });

      const valueByCategory = Array.from(categoryMap.entries()).map(([category, value]) => ({
        category,
        value,
        percentage: totalValue > 0 ? (value / totalValue) * 100 : 0
      }));

      // Group by storage area
      const storageMap = new Map<string, number>();
      items?.forEach(item => {
        const storageArea = item.storage_areas?.name || 'Uncategorized';
        const itemValue = item.quantity * item.value;
        storageMap.set(storageArea, (storageMap.get(storageArea) || 0) + itemValue);
      });

      const valueByStorageArea = Array.from(storageMap.entries()).map(([storageArea, value]) => ({
        storageArea,
        value,
        percentage: totalValue > 0 ? (value / totalValue) * 100 : 0
      }));

      return {
        totalValue,
        valueByCategory,
        valueByStorageArea
      };
    } catch (error) {
      logger.error('Error generating inventory value report:', error as Error);
      throw error;
    }
  }

  /**
   * Get inventory movement report
   */
  static async getInventoryMovementReport(
    businessId: string,
    startDate: Date,
    endDate: Date,
    groupBy: 'day' | 'week' | 'month' = 'day'
  ): Promise<InventoryMovementReport> {
    try {
      // Get all inventory transactions in the date range
      const { data: transactions, error } = await supabase
        .from('inventory_transactions')
        .select(`
          id,
          created_at,
          quantity,
          transaction_type
        `)
        .eq('business_id', businessId)
        .gte('created_at', startDate.toISOString())
        .lte('created_at', endDate.toISOString())
        .order('created_at', { ascending: true });

      if (error) throw error;

      // Group transactions by date according to groupBy parameter
      const groupedData = new Map<string, { incoming: number; outgoing: number; net: number }>();
      
      transactions?.forEach(transaction => {
        const date = new Date(transaction.created_at);
        let groupKey;

        switch (groupBy) {
          case 'week':
            // Get the week start date (Sunday)
            const weekStart = new Date(date);
            weekStart.setDate(date.getDate() - date.getDay());
            groupKey = weekStart.toISOString().split('T')[0];
            break;
          case 'month':
            groupKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            break;
          case 'day':
          default:
            groupKey = date.toISOString().split('T')[0];
            break;
        }

        if (!groupedData.has(groupKey)) {
          groupedData.set(groupKey, { incoming: 0, outgoing: 0, net: 0 });
        }

        const entry = groupedData.get(groupKey)!;
        const change = transaction.quantity;

        if (change > 0) {
          entry.incoming += change;
        } else {
          entry.outgoing += Math.abs(change);
        }

        entry.net += change;
      });

      // Convert to array and sort by date
      const movements = Array.from(groupedData.entries()).map(([date, data]) => ({
        date,
        ...data
      })).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      // Calculate totals
      const totals = movements.reduce(
        (acc, curr) => ({
          incoming: acc.incoming + curr.incoming,
          outgoing: acc.outgoing + curr.outgoing,
          net: acc.net + curr.net
        }),
        { incoming: 0, outgoing: 0, net: 0 }
      );

      return {
        period: `${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`,
        movements,
        totals
      };
    } catch (error) {
      logger.error('Error generating inventory movement report:', error as Error);
      throw error;
    }
  }

  /**
   * Get low stock report
   */
  static async getLowStockReport(businessId: string): Promise<LowStockReport> {
    try {
      // Get all low stock items
      const { data: items, error } = await supabase
        .from('inventory_items')
        .select(`
          id,
          name,
          quantity,
          unit,
          threshold,
          value,
          category,
          storage_area_id
        `)
        .eq('business_id', businessId)
        .lt('quantity', supabase.client.from('inventory_items').select('threshold'))
        .order('category');

      if (error) throw error;

      // Get last restock date for each item
      const lowStockItems = await Promise.all(items?.map(async item => {
        // Find the last positive transaction (restock) for this item
        const { data: lastTransaction } = await supabase
          .from('inventory_transactions')
          .select('created_at')
          .eq('item_id', item.id)
          .gt('quantity', 0)
          .order('created_at', { ascending: false })
          .limit(1)
          .single();

        return {
          id: item.id,
          name: item.name,
          category: item.category || 'Uncategorized',
          currentStock: item.quantity,
          threshold: item.threshold,
          deficit: item.threshold - item.quantity,
          unit: item.unit,
          value: item.value * item.quantity,
          lastRestocked: lastTransaction?.created_at || null
        };
      }) || []);

      const totalItems = lowStockItems.length;
      const totalValue = lowStockItems.reduce((sum, item) => sum + item.value, 0);

      return {
        items: lowStockItems,
        totalItems,
        totalValue
      };
    } catch (error) {
      logger.error('Error generating low stock report:', error as Error);
      throw error;
    }
  }

  /**
   * Get waste report
   */
  static async getWasteReport(
    businessId: string,
    startDate: Date,
    endDate: Date
  ): Promise<WasteReport> {
    try {
      // Get all waste logs in the date range
      const { data: wasteLogs, error } = await supabase
        .from('waste_logs')
        .select(`
          id,
          item_id,
          quantity,
          value,
          type,
          date,
          inventory_items (
            name,
            unit,
            category
          )
        `)
        .eq('business_id', businessId)
        .gte('date', startDate.toISOString())
        .lte('date', endDate.toISOString());

      if (error) throw error;

      // Calculate total waste
      const totalWaste = wasteLogs?.reduce((sum, log) => sum + log.quantity, 0) || 0;
      const totalValue = wasteLogs?.reduce((sum, log) => sum + log.value, 0) || 0;

      // Group by waste type
      const typeMap = new Map<string, { quantity: number; value: number }>();
      wasteLogs?.forEach(log => {
        const type = log.type;
        if (!typeMap.has(type)) {
          typeMap.set(type, { quantity: 0, value: 0 });
        }
        const entry = typeMap.get(type)!;
        entry.quantity += log.quantity;
        entry.value += log.value;
      });

      const wasteByType = Array.from(typeMap.entries()).map(([type, data]) => ({
        type,
        quantity: data.quantity,
        value: data.value,
        percentage: totalValue > 0 ? (data.value / totalValue) * 100 : 0
      }));

      // Group by category
      const categoryMap = new Map<string, { quantity: number; value: number }>();
      wasteLogs?.forEach(log => {
        const category = log.inventory_items?.category || 'Uncategorized';
        if (!categoryMap.has(category)) {
          categoryMap.set(category, { quantity: 0, value: 0 });
        }
        const entry = categoryMap.get(category)!;
        entry.quantity += log.quantity;
        entry.value += log.value;
      });

      const wasteByCategory = Array.from(categoryMap.entries()).map(([category, data]) => ({
        category,
        quantity: data.quantity,
        value: data.value,
        percentage: totalValue > 0 ? (data.value / totalValue) * 100 : 0
      }));

      return {
        period: `${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`,
        wasteByType,
        wasteByCategory,
        totalWaste,
        totalValue
      };
    } catch (error) {
      logger.error('Error generating waste report:', error as Error);
      throw error;
    }
  }
}