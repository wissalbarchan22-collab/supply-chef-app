import { supabase } from '../../utils/supabase';
import { createLogger } from '../utils/logger';

const logger = createLogger('InventoryTransactionService');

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

export interface TransactionWithDetails extends InventoryTransaction {
  inventory_item?: {
    name: string;
    unit: string;
    category: string;
  };
  team_member?: {
    name: string;
  };
}

export class InventoryTransactionService {
  /**
   * Get all transactions for a business
   */
  static async getTransactions(
    businessId: string,
    options: {
      itemId?: string;
      transactionType?: string;
      startDate?: Date;
      endDate?: Date;
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<{ data: TransactionWithDetails[]; count: number }> {
    try {
      const {
        itemId,
        transactionType,
        startDate,
        endDate,
        limit = 50,
        offset = 0
      } = options;

      let query = supabase
        .from('inventory_transactions')
        .select(`
          *,
          inventory_items (
            name,
            unit,
            category
          ),
          team_members (
            name
          )
        `, { count: 'exact' })
        .eq('business_id', businessId);

      if (itemId) {
        query = query.eq('item_id', itemId);
      }

      if (transactionType) {
        query = query.eq('transaction_type', transactionType);
      }

      if (startDate) {
        query = query.gte('created_at', startDate.toISOString());
      }

      if (endDate) {
        query = query.lte('created_at', endDate.toISOString());
      }

      const { data, error, count } = await query
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) throw error;

      return {
        data: data as TransactionWithDetails[] || [],
        count: count || 0
      };
    } catch (error) {
      logger.error('Error fetching inventory transactions:', error as Error);
      throw error;
    }
  }

  /**
   * Get transactions for a specific item
   */
  static async getItemTransactions(
    itemId: string,
    options: {
      startDate?: Date;
      endDate?: Date;
      limit?: number;
    } = {}
  ): Promise<TransactionWithDetails[]> {
    try {
      const { startDate, endDate, limit = 50 } = options;

      let query = supabase
        .from('inventory_transactions')
        .select(`
          *,
          inventory_items (
            name,
            unit,
            category
          ),
          team_members (
            name
          )
        `)
        .eq('item_id', itemId);

      if (startDate) {
        query = query.gte('created_at', startDate.toISOString());
      }

      if (endDate) {
        query = query.lte('created_at', endDate.toISOString());
      }

      const { data, error } = await query
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;

      return data as TransactionWithDetails[] || [];
    } catch (error) {
      logger.error('Error fetching item transactions:', error as Error);
      throw error;
    }
  }

  /**
   * Create a new transaction
   */
  static async createTransaction(transaction: Omit<InventoryTransaction, 'id' | 'created_at'>): Promise<InventoryTransaction> {
    try {
      const { data, error } = await supabase
        .from('inventory_transactions')
        .insert(transaction)
        .select()
        .single();

      if (error) throw error;

      return data as InventoryTransaction;
    } catch (error) {
      logger.error('Error creating inventory transaction:', error as Error);
      throw error;
    }
  }

  /**
   * Get transaction by ID
   */
  static async getTransaction(transactionId: string): Promise<TransactionWithDetails | null> {
    try {
      const { data, error } = await supabase
        .from('inventory_transactions')
        .select(`
          *,
          inventory_items (
            name,
            unit,
            category
          ),
          team_members (
            name
          )
        `)
        .eq('id', transactionId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return null; // Not found
        }
        throw error;
      }

      return data as TransactionWithDetails;
    } catch (error) {
      logger.error('Error fetching transaction:', error as Error);
      throw error;
    }
  }

  /**
   * Get transaction summary by period
   */
  static async getTransactionSummary(
    businessId: string,
    options: {
      startDate?: Date;
      endDate?: Date;
      groupBy?: 'day' | 'week' | 'month';
    } = {}
  ): Promise<any[]> {
    try {
      const { startDate, endDate, groupBy = 'day' } = options;

      // This would typically be a database function or stored procedure
      // For now, we'll fetch all transactions and aggregate them in JavaScript
      let query = supabase
        .from('inventory_transactions')
        .select(`
          created_at,
          quantity,
          transaction_type
        `)
        .eq('business_id', businessId);

      if (startDate) {
        query = query.gte('created_at', startDate.toISOString());
      }

      if (endDate) {
        query = query.lte('created_at', endDate.toISOString());
      }

      const { data, error } = await query;

      if (error) throw error;

      // Group by date according to groupBy parameter
      const groupedData = data?.reduce((acc, transaction) => {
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

        if (!acc[groupKey]) {
          acc[groupKey] = {
            date: groupKey,
            purchase: 0,
            sale: 0,
            adjustment: 0,
            waste: 0,
            transfer: 0,
            total: 0
          };
        }

        const changeValue = transaction.quantity;
        acc[groupKey][transaction.transaction_type] += changeValue;
        acc[groupKey].total += changeValue;

        return acc;
      }, {});

      // Convert to array and sort by date
      return Object.values(groupedData || {}).sort((a: any, b: any) => 
        new Date(a.date).getTime() - new Date(b.date).getTime()
      );
    } catch (error) {
      logger.error('Error fetching transaction summary:', error as Error);
      throw error;
    }
  }

  /**
   * Subscribe to transaction changes
   */
  static subscribeToTransactions(
    businessId: string,
    onUpdate: (payload: any) => void
  ) {
    return supabase
      .channel('inventory_transaction_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'inventory_transactions',
          filter: `business_id=eq.${businessId}`
        },
        onUpdate
      )
      .subscribe();
  }
}