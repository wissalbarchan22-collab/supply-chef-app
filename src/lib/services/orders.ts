import { supabase } from '../../utils/supabase';
import { createLogger } from '../utils/logger';
import { OrderStatus } from '../../constants/orderConstants';
import { NotificationService } from './notifications';

const logger = createLogger('OrderService');

// ─── INTERFACES ───────────────────────────────────────────────────────────────

export interface Order {
  id: string;
  business_id: string;
  supplier_id: string;
  status: OrderStatus;
  delivery_date: string;
  delivery_time: string;
  subtotal: number;
  vat: number;
  total: number;
  note?: string;
  created_at: string;
}

export interface OrderItem {
  id: string;
  order_id?: string;
  product_id?: string;
  quantity: number;
  unit_price?: number;
  total_price?: number;
  name?: string;
  unit?: string;
  price?: number;
  product_tva?: number;
  original_quantity?: number;
}

export interface ActivityLogEntry {
  id: string;
  order_id: string;
  actor_type: 'supplier' | 'restaurant';
  message: string;
  created_at: string;
}

export interface OrderWithDetails extends Order {
  supplier: { name: string; logo: string; is_internal?: boolean };
  business: { name: string; address: string; logo_url?: string };
  items: OrderItem[];
  customer?: { name: string; email: string; phone: string };
  activity_log?: ActivityLogEntry[];
}

// ─── NOTIFICATION HELPER ──────────────────────────────────────────────────────

const STATUS_TO_NOTIF: Partial<Record<OrderStatus, 'order_placed' | 'order_confirmed' | 'order_ready' | 'order_canceled' | 'order_delayed'>> = {
  confirmed: 'order_confirmed',
  processing:'order_confirmed',
  shipped:   'order_ready',
  delivered: 'order_ready',
  canceled:  'order_canceled',
  disputed:  'order_delayed',
};

async function fireOrderNotification(orderId: string, status: OrderStatus): Promise<void> {
  const notifType = STATUS_TO_NOTIF[status];
  if (!notifType) return;
  try {
    const { data: order } = await supabase
      .from('orders')
      .select('business_id, suppliers(name)')
      .eq('id', orderId)
      .single();
    if (!order) return;
    const { data: biz } = await supabase
      .from('businesses')
      .select('user_id')
      .eq('id', order.business_id)
      .single();
    if (!biz?.user_id) return;
    await NotificationService.notifyOrder(
      { business_id: order.business_id, user_id: biz.user_id },
      notifType,
      { orderNumber: orderId.slice(0, 8).toUpperCase(), supplierName: (order as any).suppliers?.name ?? '' },
      `/orders/${orderId}`,
    );
  } catch (e) {
    logger.error('fireOrderNotification failed (non-blocking):', e as Error);
  }
}

// ─── SERVICE ──────────────────────────────────────────────────────────────────

export class OrderService {

  // ─── GET SUPPLIER ORDERS ──────────────────────────────────────────────────

  static async getSupplierOrders(
    supplierId: string,
    status?: string,
    sortBy: string = 'created_at',
    sortDirection: 'asc' | 'desc' = 'desc',
    page: number = 1,
    limit: number = 10
  ): Promise<{ data: OrderWithDetails[]; count: number }> {
    if (!supplierId) throw new Error('Supplier ID is required');
    try {
      let query = supabase
        .from('orders')
        .select(
          `*, businesses(id,name,address,logo_url), suppliers(name,logo,is_internal),
           order_items(id,product_id,quantity,unit_price,total_price,items(id,name,unit,tva))`,
          { count: 'exact' }
        )
        .eq('supplier_id', supplierId);
      if (status && status !== 'all') {
        if (status === 'upcoming')  query = query.in('status', ['pending', 'confirmed']);
        else if (status === 'past') query = query.in('status', ['delivered', 'canceled']);
        else                        query = query.eq('status', status.toLowerCase());
      }
      query = query.order(sortBy, { ascending: sortDirection === 'asc' });
      const from = (page - 1) * limit;
      query = query.range(from, from + limit - 1);
      const { data, error, count } = await query;
      if (error) throw error;
      const formattedOrders = data.map((order: any) => ({
        id: order.id, business_id: order.business_id, supplier_id: order.supplier_id,
        status: order.status, delivery_date: order.delivery_date, delivery_time: order.delivery_time,
        subtotal: order.subtotal, vat: order.vat, total: order.total, note: order.note, created_at: order.created_at,
        business: { name: order.businesses?.name || 'Unknown Business', address: order.businesses?.address || 'Unknown Address', logo_url: order.businesses?.logo_url },
        supplier: { name: order.suppliers?.name || 'Unknown Supplier', logo: order.suppliers?.logo || 'https://via.placeholder.com/100', is_internal: order.suppliers?.is_internal },
        items: (order.order_items || []).map((item: any) => ({
          id: item.id, product_id: item.product_id, name: item.items?.name || 'Unknown Product',
          quantity: item.quantity, unit: item.items?.unit || 'unit',
          unit_price: item.unit_price, total_price: item.total_price,
          price: item.unit_price || 0, product_tva: item.items?.tva,
        })),
      }));
      return { data: formattedOrders, count: count || 0 };
    } catch (error) {
      logger.error('Error fetching supplier orders:', error);
      throw error;
    }
  }

  // ─── GET BUSINESS ORDERS ──────────────────────────────────────────────────

  static async getBusinessOrders(
    businessId: string,
    status?: string,
    sortBy: string = 'created_at',
    sortDirection: 'asc' | 'desc' = 'desc',
    page: number = 1,
    limit: number = 10
  ): Promise<{ data: OrderWithDetails[]; count: number }> {
    if (!businessId) throw new Error('Business ID is required');
    try {
      let query = supabase
        .from('orders')
        .select(
          `*, suppliers(id,name,logo,is_internal),
           order_items(id,product_id,quantity,unit_price,total_price,items(id,name,unit,price,tva))`,
          { count: 'exact' }
        )
        .eq('business_id', businessId);
      if (status && status !== 'all') {
        if (status === 'upcoming')  query = query.in('status', ['pending', 'confirmed']);
        else if (status === 'past') query = query.in('status', ['delivered', 'canceled']);
        else                        query = query.eq('status', status.toLowerCase());
      }
      query = query.order(sortBy, { ascending: sortDirection === 'asc' });
      const from = (page - 1) * limit;
      query = query.range(from, from + limit - 1);
      const { data, error, count } = await query;
      if (error) throw error;
      const formattedOrders = data.map((order: any) => {
        const isReviewing = ['partial_pending', 'partial_review', 'edit_pending'].includes(order.status);
        const itemSnapshots = order.item_snapshots;
        return {
          id: order.id, business_id: order.business_id, supplier_id: order.supplier_id,
          status: order.status, delivery_date: order.delivery_date, delivery_time: order.delivery_time,
          subtotal: order.subtotal, vat: order.vat, total: order.total, note: order.note, created_at: order.created_at,
          supplier: { name: order.suppliers?.name || 'Unknown Supplier', logo: order.suppliers?.logo || 'https://via.placeholder.com/100', is_internal: order.suppliers?.is_internal },
          business: { name: 'N/A', address: 'N/A' },
          items: (order.order_items || []).map((item: any) => {
            const formattedItem: OrderItem = {
              id: item.id, product_id: item.product_id, name: item.items?.name || 'Unknown Product',
              quantity: item.quantity, unit: item.items?.unit || 'unit',
              unit_price: item.unit_price, total_price: item.total_price,
              price: item.unit_price || 0, product_tva: item.items?.tva,
            };
            if (isReviewing && itemSnapshots) {
              const originalItem = itemSnapshots.find((s: any) => s.product_id === item.product_id);
              if (originalItem) formattedItem.original_quantity = originalItem.quantity;
            }
            return formattedItem;
          }),
        };
      });
      return { data: formattedOrders, count: count || 0 };
    } catch (error) {
      logger.error('Error fetching business orders:', error);
      throw error;
    }
  }

  // ─── GET ORDER BY ID ──────────────────────────────────────────────────────

  static async getOrderById(orderId: string): Promise<OrderWithDetails | null> {
    if (!orderId) throw new Error('Order ID is required');
    try {
      const { data, error } = await supabase
        .from('orders')
        .select(`
          *, suppliers(id,name,logo,is_internal), businesses(id,name,address,logo_url),
          order_items(id,product_id,quantity,unit_price,total_price,items!inner(id,name,unit,price,tva)),
          order_activity(id,order_id,actor_type,message,created_at)
        `)
        .eq('id', orderId)
        .single();
      if (error) {
        if (error.code === 'PGRST116') return null;
        throw error;
      }
      const isReviewing = ['partial_pending', 'partial_review', 'edit_pending'].includes(data.status);
      const itemSnapshots = data.item_snapshots;
      return {
        id: data.id, business_id: data.business_id, supplier_id: data.supplier_id,
        status: data.status as OrderStatus, delivery_date: data.delivery_date, delivery_time: data.delivery_time,
        subtotal: data.subtotal, vat: data.vat, total: data.total, note: data.note, created_at: data.created_at,
        supplier: {
          name: data.suppliers?.name || 'Unknown Supplier',
          logo: data.suppliers?.logo || 'https://via.placeholder.com/100',
          is_internal: data.suppliers?.is_internal,
        },
        business: { name: data.businesses?.name || 'Unknown Business', address: data.businesses?.address || 'Unknown Address', logo_url: data.businesses?.logo_url },
        items: (data.order_items || []).map((item: any) => {
          const formattedItem: OrderItem = {
            id: item.id, product_id: item.product_id, name: item.items?.name || 'Unknown Product',
            quantity: item.quantity, unit: item.items?.unit || 'unit',
            unit_price: item.unit_price, total_price: item.total_price,
            price: item.unit_price || item.items?.price || 0,
            product_tva: item.items?.tva,
          };
          if (isReviewing && itemSnapshots) {
            const originalItem = itemSnapshots.find((s: any) => s.product_id === item.product_id);
            if (originalItem) formattedItem.original_quantity = originalItem.quantity;
          }
          return formattedItem;
        }),
        activity_log: (data.order_activity || [])
          .map((e: any) => ({ id: e.id, order_id: e.order_id, actor_type: e.actor_type as 'supplier' | 'restaurant', message: e.message, created_at: e.created_at }))
          .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
      };
    } catch (error) {
      logger.error('Error fetching order details:', error);
      throw error;
    }
  }

  // ─── UPDATE ORDER STATUS — internal orders (unchanged) ────────────────────

  static async updateOrderStatus(
    orderId: string,
    status: OrderStatus,
    actor?: { type: 'supplier' | 'restaurant'; message?: string }
  ): Promise<Order> {
    if (!orderId) throw new Error('Order ID is required');
    const VALID_STATUSES: OrderStatus[] = [
      'pending', 'edit_pending', 'confirmed', 'processing', 'shipped',
      'delivered', 'partial_pending', 'partial_review', 'disputed',
      'invoiced', 'paid', 'canceled',
    ];
    if (!VALID_STATUSES.includes(status)) {
      throw new Error(`Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`);
    }
    try {
      const { data, error } = await supabase
        .from('orders')
        .update({ status })
        .eq('id', orderId)
        .select()
        .single();
      if (error) { logger.error(`Error updating order ${orderId} status to ${status}:`, error); throw error; }
      if (actor) {
        const message = actor.message || `Order status updated to ${status.replace('_', ' ')}`;
        await this.addNoteToOrder(orderId, message, actor.type);
      } else {
        const inferredActor = ['delivered', 'canceled', 'disputed'].includes(status) ? 'restaurant' : 'supplier';
        await this.addNoteToOrder(orderId, `Order status updated to ${status.replace('_', ' ')}`, inferredActor);
      }
      fireOrderNotification(orderId, status).catch(() => {});
      return data as Order;
    } catch (error) {
      logger.error('Error updating order status:', error);
      throw error;
    }
  }

  // ─── UPDATE EXTERNAL ORDER STATUS ────────────────────────────────────────
  // For external (WhatsApp) supplier orders. Uses the same DB status values
  // as internal orders — no schema change needed. Only statuses valid in the
  // external flow are accepted here (pending → confirmed/canceled → delivered
  // → invoiced → paid). Actor is always 'restaurant'.

  static async updateExternalOrderStatus(
    orderId: string,
    status: OrderStatus,
  ): Promise<Order> {
    if (!orderId) throw new Error('Order ID is required');

    const VALID_EXT_STATUSES: OrderStatus[] = [
      'confirmed', 'canceled', 'delivered', 'invoiced', 'paid',
    ];
    if (!VALID_EXT_STATUSES.includes(status)) {
      throw new Error(`Invalid external order status. Must be one of: ${VALID_EXT_STATUSES.join(', ')}`);
    }

    try {
      const { data, error } = await supabase
        .from('orders')
        .update({ status })
        .eq('id', orderId)
        .select()
        .single();

      if (error) {
        logger.error(`Error updating external order ${orderId} status to ${status}:`, error);
        throw error;
      }

      const activityMessages: Partial<Record<OrderStatus, string>> = {
        confirmed: 'Supplier confirmed the order via WhatsApp',
        canceled:  'Order cancelled by supplier (reported via WhatsApp)',
        delivered: 'Delivery confirmed by restaurant',
        invoiced:  'Order marked as invoiced',
        paid:      'Order marked as paid',
      };

      await this.addNoteToOrder(
        orderId,
        activityMessages[status] ?? `Status updated to ${status}`,
        'restaurant',
      );

      fireOrderNotification(orderId, status).catch(() => {});
      return data as Order;
    } catch (error) {
      logger.error('Error updating external order status:', error);
      throw error;
    }
  }

  // ─── UPDATE ORDER WITH ITEMS ──────────────────────────────────────────────

  static async updateOrder(
    orderId: string,
    orderData: Partial<Order>,
    items: OrderItem[],
    actorType?: 'supplier' | 'restaurant'
  ): Promise<OrderWithDetails | null> {
    logger.info(`Updating order ${orderId}`);
    try {
      const processedOrderData = { ...orderData };
      if (processedOrderData.delivery_time?.includes(' - ')) {
        processedOrderData.delivery_time = processedOrderData.delivery_time.split(' - ')[0];
      }
      const { order_snapshot, item_snapshots, business, supplier, items: _items, customer, activity_log, created_at, id, business_id, supplier_id, ...cleanOrderData } = processedOrderData as any;
      const { data, error } = await supabase.rpc('update_order_with_items', {
        p_order_id: orderId,
        p_order_data: cleanOrderData,
        p_items_data: items.map(item => ({
          product_id: item.product_id,
          quantity: item.quantity,
          unit_price: item.unit_price ?? item.price,
        })),
      });
      if (error) { logger.error('Error calling update_order_with_items RPC:', error); throw error; }
      if (actorType) {
        const message = cleanOrderData.status === 'edit_pending' ? 'Order edited and sent for approval' : 'Order details updated';
        await this.addNoteToOrder(orderId, message, actorType);
      }
      if (cleanOrderData.status) {
        fireOrderNotification(orderId, cleanOrderData.status as OrderStatus).catch(() => {});
      }
      logger.info(`Successfully updated order ${orderId}, refetching...`);
      return await this.getOrderById(orderId);
    } catch (error) {
      logger.error(`Error in updateOrder for order ${orderId}:`, error);
      throw error;
    }
  }

  // ─── CREATE ORDER ─────────────────────────────────────────────────────────
  // External orders start with 'pending' — same as internal.
  // The distinction is purely in how the order is sent (WhatsApp vs in-app).

  static async createOrder(
    businessId: string,
    supplierId: string,
    orderData: {
      deliveryDate: string;
      deliveryTime: string;
      items: Array<{ productId: string; quantity: number; unitPrice: number; product_tva?: number }>;
      subtotal: number;
      vat: number;
      total: number;
      note?: string;
    }
  ): Promise<Order> {
    if (!businessId || !supplierId) throw new Error('Business ID and Supplier ID are required');
    try {
      let deliveryTime = orderData.deliveryTime;
      if (deliveryTime?.includes(' - ')) deliveryTime = deliveryTime.split(' - ')[0];
      const orderPayload = {
        business_id: businessId, supplier_id: supplierId, status: 'pending',
        delivery_date: orderData.deliveryDate, delivery_time: deliveryTime,
        subtotal: orderData.subtotal, vat: orderData.vat, total: orderData.total, note: orderData.note,
      };
      const itemsPayload = orderData.items.map(item => ({
        productId: item.productId, quantity: item.quantity,
        unitPrice: item.unitPrice, product_tva: item.product_tva || 0,
      }));
      const { data: newOrderId, error: rpcError } = await supabase.rpc('create_order_with_items', {
        order_data: orderPayload,
        items_data: itemsPayload,
      });
      if (rpcError) throw rpcError;
      await this.addNoteToOrder(newOrderId, 'Order created', 'restaurant');
      const { data: order, error: fetchError } = await supabase
        .from('orders')
        .select('*')
        .eq('id', newOrderId)
        .single();
      if (fetchError) throw fetchError;
      ;(async () => {
        try {
          const { data: biz } = await supabase.from('businesses').select('user_id').eq('id', businessId).single();
          if (!biz?.user_id) return;
          const { data: sup } = await supabase.from('suppliers').select('name').eq('id', supplierId).single();
          await NotificationService.notifyOrder(
            { business_id: businessId, user_id: biz.user_id },
            'order_placed',
            { orderNumber: newOrderId.slice(0, 8).toUpperCase(), supplierName: sup?.name ?? '' },
            `/orders/${newOrderId}`,
          );
        } catch (e) { logger.error('notifyOrder(order_placed) failed:', e as Error); }
      })();
      return order as Order;
    } catch (error) {
      logger.error('Error creating order:', error);
      throw error;
    }
  }

  // ─── APPROVE PARTIAL DELIVERY ─────────────────────────────────────────────

  static async approvePartialDelivery(orderId: string): Promise<Order> {
    logger.info(`Approving partial delivery for order ${orderId}`);
    return this.updateOrderStatus(orderId, 'invoiced', { type: 'restaurant', message: 'Partial delivery approved' });
  }

  // ─── SEND PAYMENT REMINDER ────────────────────────────────────────────────

  static async sendPaymentReminder(orderId: string): Promise<void> {
    if (!orderId) throw new Error('Order ID is required');
    try {
      await this.addNoteToOrder(orderId, 'Payment reminder sent to restaurant', 'supplier');
    } catch (error) { logger.error('Error sending payment reminder:', error); }
  }

  // ─── ADD NOTE TO ORDER ────────────────────────────────────────────────────

  static async addNoteToOrder(orderId: string, message: string, actorType: 'supplier' | 'restaurant'): Promise<void> {
    if (!orderId) throw new Error('Order ID is required');
    try {
      const { error } = await supabase.from('order_activity').insert({
        order_id: orderId, actor_type: actorType, message, created_at: new Date().toISOString(),
      });
      if (error) throw error;
    } catch (error) { logger.error('Error adding note to order:', error); }
  }

  // ─── SUBSCRIPTIONS ────────────────────────────────────────────────────────

  static async subscribeToBusinessOrders(businessId: string, callback: (payload: any) => void) {
    if (!businessId) throw new Error('Business ID is required');
    const subscription = supabase.channel(`business_orders_${businessId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `business_id=eq.${businessId}` }, callback)
      .subscribe();
    return { unsubscribe: () => subscription.unsubscribe() };
  }

  static async subscribeToSupplierOrders(supplierId: string, callback: (payload: any) => void) {
    if (!supplierId) throw new Error('Supplier ID is required');
    const subscription = supabase.channel(`supplier_orders_${supplierId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `supplier_id=eq.${supplierId}` }, callback)
      .subscribe();
    return { unsubscribe: () => subscription.unsubscribe() };
  }

  static async subscribeToOrderDetails(orderId: string, callback: (payload: any) => void) {
    if (!orderId) throw new Error('Order ID is required');
    const subscription = supabase.channel(`order_details_${orderId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders',         filter: `id=eq.${orderId}` }, callback)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items',    filter: `order_id=eq.${orderId}` }, callback)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_activity', filter: `order_id=eq.${orderId}` }, callback)
      .subscribe();
    return { unsubscribe: () => subscription.unsubscribe() };
  }

  static async subscribeToOrderItems(orderId: string, callback: (payload: any) => void) {
    return this.subscribeToOrderDetails(orderId, callback);
  }
}