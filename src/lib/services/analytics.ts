import { supabase } from '../supabase/client'; // Adjust the import path if necessary
import { RealtimeChannel } from '@supabase/supabase-js';

export type TimeRange = 'today' | 'week' | 'month';

export interface OrderSummary {
  totalOrders: number;
  totalValue: number;
  confirmedOrders: number;
  pendingOrders: number;
  canceledOrders: number;
}

export interface OrderedItem {
  name: string;
  quantity: number;
  percentage: number;
}

export interface ProcurementCost {
  date: string; // YYYY-MM-DD format
  totalCost: number;
}

export class AnalyticsService {

  private static getTimestampRange(timeRange: TimeRange): { gt: string, lt?: string } {
    const now = new Date();
    let startDate: Date;

    switch (timeRange) {
      case 'today':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case 'week':
        const dayOfWeek = now.getDay(); // Sunday is 0
        startDate = new Date(now);
        startDate.setDate(now.getDate() - dayOfWeek);
        startDate.setHours(0, 0, 0, 0);
        break;
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      default:
        startDate = new Date(now);
        startDate.setDate(now.getDate() - 7); // Default to a week
        break;
    }

    const endDate = new Date(now);
     if (timeRange === 'today') {
         endDate.setHours(23, 59, 59, 999);
     }


    return {
      gt: startDate.toISOString(),
      lt: endDate.toISOString(),
    };
  }


  static async getOrderSummary(businessId: string, timeRange: TimeRange): Promise<OrderSummary> {
    try {
      const { gt, lt } = this.getTimestampRange(timeRange);

      // Fetch orders within the time range
      const { data: orders, count, error: ordersError } = await supabase
        .from('orders')
        .select('id, status', { count: 'exact' })
        .eq('business_id', businessId)
        .gte('created_at', gt)
        .lte('created_at', lt);

      if (ordersError) {
        console.error('Error fetching orders for summary:', ordersError);
        return {
          totalOrders: 0, totalValue: 0, confirmedOrders: 0, pendingOrders: 0, canceledOrders: 0,
        };
      }

      const totalOrders = count || 0;
      let confirmedOrders = 0;
      let pendingOrders = 0;
      let canceledOrders = 0;

      if (orders) {
        orders.forEach(order => {
          if (order.status === 'confirmed') {
            confirmedOrders++;
          } else if (order.status === 'pending') {
            pendingOrders++;
          } else if (order.status === 'canceled') {
            canceledOrders++;
          }
        });
      }

      // Calculate total value by summing order_items.total_price for these orders
       let totalValue = 0;
       if (orders && orders.length > 0) {
           const orderIds = orders.map(order => order.id);
            const { data: orderItems, error: orderItemsError } = await supabase
                .from('order_items')
                .select('total_price')
                .in('order_id', orderIds); // Use the array of orderIds here

            if (orderItemsError) {
                console.error('Error fetching order items for total value:', orderItemsError);
                // Proceed with totalValue = 0, as we can't get item prices
            } else if (orderItems) {
                totalValue = orderItems.reduce((sum, item) => sum + (item.total_price || 0), 0);
            }
       }


      return {
        totalOrders,
        totalValue,
        confirmedOrders,
        pendingOrders,
        canceledOrders,
      };

    } catch (error) {
      console.error('Exception fetching order summary:', error);
      return {
        totalOrders: 0, totalValue: 0, confirmedOrders: 0, pendingOrders: 0, canceledOrders: 0,
      };
    }
  }

  static async getMostOrderedItems(businessId: string, timeRange: TimeRange): Promise<OrderedItem[]> {
    try {
        const { gt, lt } = this.getTimestampRange(timeRange);

        // First, fetch the relevant order IDs
        const { data: orders, error: ordersError } = await supabase
            .from('orders')
            .select('id')
            .eq('business_id', businessId)
            .gte('created_at', gt)
            .lte('created_at', lt);

         if (ordersError) {
             console.error('Error fetching order IDs for most ordered items:', ordersError);
             return [];
         }

         const orderIds = orders ? orders.map(order => order.id) : [];

         if (orderIds.length === 0) {
             return []; // No orders in this period, so no most ordered items
         }


        // Then, query order_items for these order IDs and join with items
        const { data: orderItems, error: orderItemsError } = await supabase
            .from('order_items')
            .select(`
                quantity,
                items ( name )
            `)
            .in('order_id', orderIds); // Use the array of orderIds here


        if (orderItemsError) {
            console.error('Error fetching most ordered items details:', orderItemsError);
            return [];
        }

        const itemQuantities: { [key: string]: number } = {};
        let grandTotalQuantity = 0;

        if (orderItems) {
            orderItems.forEach(item => {
                 // Access the nested item name
                const itemName = (item.items as any)?.name; // Adjust type casting if 'items' relationship is typed
                const itemQty = item.quantity;

                if (itemName && typeof itemQty === 'number') {
                     itemQuantities[itemName] = (itemQuantities[itemName] || 0) + itemQty;
                     grandTotalQuantity += itemQty;
                }
            });
        }

        const mostOrderedItemsArray: OrderedItem[] = Object.keys(itemQuantities)
            .map(itemName => ({
                name: itemName,
                quantity: itemQuantities[itemName],
                percentage: grandTotalQuantity > 0 ? (itemQuantities[itemName] / grandTotalQuantity) * 100 : 0,
            }))
            .sort((a, b) => b.quantity - a.quantity) // Sort by quantity descending
            .slice(0, 4); // Take top 4

        return mostOrderedItemsArray;

    } catch (error) {
        console.error('Exception fetching most ordered items:', error);
        return [];
    }
  }

 static async getProcurementCosts(businessId: string, timePeriod: TimeRange): Promise<ProcurementCost[]> {
     try {
         const { gt, lt } = this.getTimestampRange(timePeriod);

         // First, fetch the relevant order IDs
         const { data: orders, error: ordersError } = await supabase
             .from('orders')
             .select('id, created_at') // Also select created_at here
             .eq('business_id', businessId)
             .gte('created_at', gt)
             .lte('created_at', lt);

          if (ordersError) {
              console.error('Error fetching order IDs for procurement costs:', ordersError);
              return [];
          }

          const orderIds = orders ? orders.map(order => order.id) : [];

          if (orderIds.length === 0) {
              return []; // No orders in this period, so no procurement costs
          }

          // Map order created_at to their IDs for later grouping
          const orderDates: { [key: string]: string } = {};
          if (orders) {
              orders.forEach(order => {
                  orderDates[order.id] = order.created_at;
              });
          }


         // Then, query order_items for these order IDs
         const { data: orderItems, error: orderItemsError } = await supabase
             .from('order_items')
             .select(`
                 order_id,
                 total_price
             `)
             .in('order_id', orderIds); // Use the array of orderIds here


         if (orderItemsError) {
             console.error('Error fetching order items for procurement costs:', orderItemsError);
             return [];
         }

         const dailyCosts: { [key: string]: number } = {};

         if (orderItems) {
             orderItems.forEach(item => {
                 const orderId = item.order_id;
                 const total_price = item.total_price;
                 const createdAt = orderDates[orderId]; // Get created_at from the first query


                 if (createdAt && typeof total_price === 'number') {
                     // Extract the date part (YYYY-MM-DD) from the order's created_at timestamp
                     const orderDate = new Date(createdAt).toISOString().split('T')[0];
                     dailyCosts[orderDate] = (dailyCosts[orderDate] || 0) + total_price;
                 }
             });
         }

         // Convert the dailyCosts object into an array of ProcurementCost objects
         // and sort by date
         const procurementCostsArray: ProcurementCost[] = Object.keys(dailyCosts)
             .map(date => ({
                 date: date,
                 totalCost: dailyCosts[date],
             }))
             .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()); // Sort chronologically

         return procurementCostsArray;

     } catch (error) {
         console.error('Exception fetching procurement costs:', error);
         return [];
     }
 }


  static subscribeToUpdates(
    businessId: string,
    onOrderUpdate: () => void,
    onProcurementUpdate: () => void // Keep this for potential future use, though order updates will likely trigger both
  ): () => void {
    if (!businessId) {
      console.warn('Cannot subscribe to updates: businessId is not provided.');
      return () => {}; // Return a no-op unsubscribe function
    }

    console.log(`Subscribing to order updates for businessId: ${businessId}`);

    // Supabase Realtime subscription for the 'orders' table
    const ordersChannel: RealtimeChannel = supabase
      .channel(`orders:business_id=eq.${businessId}`) // Listen to changes in the 'orders' table filtered by business_id
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders',  filter: `business_id=eq.${businessId}`}, (payload) => {
        console.log('Change received (orders):', payload);
        // When any change occurs (INSERT, UPDATE, DELETE) on an order,
        // trigger the update callback to re-fetch analytics data.
        onOrderUpdate();

        // Since order changes affect procurement costs, trigger that update too.
        onProcurementUpdate();
      })
       // Also subscribe to changes in order_items, as these directly affect value and item counts
       // You might need additional Realtime configuration in Supabase for this.
       // Note: Realtime on order_items might not have business_id directly,
       // so you might receive updates for order_items belonging to other businesses
       // if your RLS policies allow it or if you don't filter here.
       // Filtering by business_id in the '.on' method for order_items is not
       // directly possible as business_id is in the 'orders' table.
       // A common pattern is to use a database trigger to update the 'orders'
       // table (e.g., update a 'last_item_change_at' timestamp) when order_items
       // change, and then listen to changes on the 'orders' table.
       // For now, we'll keep the subscription on order_items as a potential
       // trigger, but be aware of the potential for unnecessary re-fetches.
       .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items'}, (payload) => {
           console.log('Change received (order_items):', payload);
            // Trigger a re-fetch of analytics data
           onOrderUpdate(); // Re-fetch analytics data
       })
      .subscribe((status) => {
        console.log('Supabase Realtime subscription status (orders channel):', status);
         if (status === 'SUBSCRIBED') {
           console.log('Successfully subscribed to orders channel.');
         } else if (status === 'CHANNEL_ERROR') {
           console.error('Error subscribing to orders channel:', status);
         } else if (status === 'TIMED_OUT') {
           console.warn('Supabase Realtime subscription timed out.');
         } else if (status === 'CLOSED') {
            console.log('Supabase Realtime subscription closed.');
         }
      });


    // Return a cleanup function that unsubscribes from the channel
    return () => {
      console.log(`Unsubscribing from orders channel for businessId: ${businessId}`);
      supabase.removeChannel(ordersChannel);
    };
  }
}
