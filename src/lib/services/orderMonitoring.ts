import { createLogger } from '../utils/logger';
import { supabase } from '../supabase';

const logger = createLogger('OrderMonitoring');

/**
 * Service for monitoring order processing and delivery
 */
export class OrderMonitoring {
  /**
   * Start monitoring an order
   */
  static startMonitoring(orderId: string, callbacks: {
    onStatusChange?: (newStatus: string) => void;
    onDeliveryUpdate?: (estimatedTime: string) => void;
    onError?: (error: Error) => void;
  }) {
    try {
      // Subscribe to order updates
      const orderSubscription = supabase
        .channel(`order-${orderId}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'orders',
            filter: `id=eq.${orderId}`
          },
          (payload) => {
            logger.info(`Order ${orderId} updated:`, payload);
            
            // Check if status changed
            if (payload.new.status !== payload.old.status) {
              logger.info(`Order ${orderId} status changed from ${payload.old.status} to ${payload.new.status}`);
              callbacks.onStatusChange?.(payload.new.status);
            }
            
            // Check if delivery time changed
            if (payload.new.delivery_time !== payload.old.delivery_time) {
              logger.info(`Order ${orderId} delivery time changed from ${payload.old.delivery_time} to ${payload.new.delivery_time}`);
              callbacks.onDeliveryUpdate?.(payload.new.delivery_time);
            }
          }
        )
        .subscribe((status) => {
          if (status !== 'SUBSCRIBED') {
            logger.warn(`Order monitoring subscription status: ${status}`);
          }
        });
      
      // Return a function to stop monitoring
      return () => {
        supabase.removeChannel(orderSubscription);
      };
    } catch (error) {
      logger.error(`Error starting order monitoring for order ${orderId}:`, error as Error);
      callbacks.onError?.(error as Error);
      
      // Return a no-op function
      return () => {};
    }
  }
  
  /**
   * Get order processing metrics
   */
  static async getOrderMetrics(businessId: string, period: 'day' | 'week' | 'month' = 'week') {
    try {
      // Calculate date range
      const now = new Date();
      const startDate = new Date();
      
      switch (period) {
        case 'day':
          startDate.setDate(now.getDate() - 1);
          break;
        case 'week':
          startDate.setDate(now.getDate() - 7);
          break;
        case 'month':
          startDate.setMonth(now.getMonth() - 1);
          break;
      }
      
      // Get orders in the date range
      const { data: orders, error } = await supabase
        .from('orders')
        .select('id, status, created_at, delivery_date')
        .eq('business_id', businessId)
        .gte('created_at', startDate.toISOString())
        .lte('created_at', now.toISOString());
      
      if (error) throw error;
      
      // Calculate metrics
      const totalOrders = orders.length;
      const pendingOrders = orders.filter(order => order.status === 'pending').length;
      const confirmedOrders = orders.filter(order => order.status === 'confirmed').length;
      const deliveredOrders = orders.filter(order => order.status === 'delivered').length;
      const canceledOrders = orders.filter(order => order.status === 'canceled').length;
      
      // Calculate average time to confirmation
      const confirmationTimes = orders
        .filter(order => order.status !== 'pending')
        .map(order => {
          const createdAt = new Date(order.created_at);
          const deliveryDate = new Date(order.delivery_date);
          return (deliveryDate.getTime() - createdAt.getTime()) / (1000 * 60); // minutes
        });
      
      const avgConfirmationTime = confirmationTimes.length > 0
        ? confirmationTimes.reduce((sum, time) => sum + time, 0) / confirmationTimes.length
        : 0;
      
      return {
        totalOrders,
        pendingOrders,
        confirmedOrders,
        deliveredOrders,
        canceledOrders,
        avgConfirmationTime,
        period
      };
    } catch (error) {
      logger.error(`Error getting order metrics for business ${businessId}:`, error as Error);
      throw error;
    }
  }
  
  /**
   * Check for stuck orders (pending for too long)
   */
  static async checkForStuckOrders(businessId: string, thresholdHours: number = 24) {
    try {
      // Calculate threshold date
      const thresholdDate = new Date();
      thresholdDate.setHours(thresholdDate.getHours() - thresholdHours);
      
      // Get stuck orders
      const { data: stuckOrders, error } = await supabase
        .from('orders')
        .select('id, supplier_id, created_at, suppliers(name)')
        .eq('business_id', businessId)
        .eq('status', 'pending')
        .lt('created_at', thresholdDate.toISOString());
      
      if (error) throw error;
      
      return {
        count: stuckOrders.length,
        orders: stuckOrders.map(order => ({
          id: order.id,
          supplierId: order.supplier_id,
          supplierName: order.suppliers.name || 'Unknown Supplier',
          createdAt: order.created_at,
          pendingHours: Math.round((Date.now() - new Date(order.created_at).getTime()) / (1000 * 60 * 60))
        }))
      };
    } catch (error) {
      logger.error(`Error checking for stuck orders for business ${businessId}:`, error as Error);
      throw error;
    }
  }
}