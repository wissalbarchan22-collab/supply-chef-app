import { supabase } from '../../lib/supabase';
import { Database } from '../../types/supabase';
import { createLogger } from '../utils/logger';

const logger = createLogger('DatabaseService');

type TableName = keyof Database['public']['Tables'];

export class DatabaseService {
  static async checkConnection(): Promise<boolean> {
    try {
      const { error } = await supabase.from('suppliers').select('id').limit(1);
      if (error) {
        logger.error('Database connection error:', error);
        return false;
      }
      return true;
    } catch (error) {
      logger.error('Database connection error:', error as Error);
      return false;
    }
  }

  static async runHealthCheck(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    tables: Record<string, boolean>;
    message: string;
  }> {
    try {
      const tables: TableName[] = [
        'businesses',
        'suppliers',
        'inventory_items',
        'order_items',
        'orders',
        'items',
        'conversations',
        'storage_areas',
        'stock_counts',
        'waste_logs'
      ];

      const results = await Promise.all(
        tables.map(async (table) => {
          try {
            const { error } = await supabase.from(table).select('id').limit(1);
            return { table, success: !error };
          } catch {
            return { table, success: false };
          }
        })
      );

      const tableStatus = results.reduce((acc, { table, success }) => {
        acc[table] = success;
        return acc;
      }, {} as Record<string, boolean>);

      const failureCount = results.filter(r => !r.success).length;

      let status: 'healthy' | 'degraded' | 'unhealthy';
      let message: string;

      if (failureCount === 0) {
        status = 'healthy';
        message = 'All database tables are accessible';
      } else if (failureCount <= 2) {
        status = 'degraded';
        message = `${failureCount} database tables are inaccessible`;
      } else {
        status = 'unhealthy';
        message = `${failureCount} database tables are inaccessible`;
      }

      return { status, tables: tableStatus, message };
    } catch (error) {
      logger.error('Error running database health check:', error as Error);
      return {
        status: 'unhealthy',
        tables: {},
        message: 'Failed to run database health check'
      };
    }
  }

  static async tableExists(tableName: TableName): Promise<boolean> {
    try {
      const { error } = await supabase.from(tableName).select('id').limit(1);
      return !error;
    } catch {
      return false;
    }
  }

  static async getRowCount(tableName: TableName): Promise<number> {
    try {
      const { count, error } = await supabase
        .from(tableName)
        .select('*', { count: 'exact', head: true });

      if (error) {
        logger.error(`Error getting row count for ${tableName}:`, error);
        return 0;
      }

      return count || 0;
    } catch (error) {
      logger.error(`Error getting row count for ${tableName}:`, error as Error);
      return 0;
    }
  }

  static async getDatabaseStats(): Promise<{
    tables: { name: string; count: number }[];
    totalRows: number;
  }> {
    try {
      const tables: TableName[] = [
        'businesses',
        'suppliers',
        'inventory_items',
        'orders',
        'order_items',
        'items',
        'conversations',
        'storage_areas',
        'stock_counts',
        'waste_logs'
      ];

      const counts = await Promise.all(
        tables.map(async (table) => {
          const count = await this.getRowCount(table);
          return { name: table, count };
        })
      );

      const totalRows = counts.reduce((sum, { count }) => sum + count, 0);

      return { tables: counts, totalRows };
    } catch (error) {
      logger.error('Error getting database stats:', error as Error);
      return { tables: [], totalRows: 0 };
    }
  }
}
