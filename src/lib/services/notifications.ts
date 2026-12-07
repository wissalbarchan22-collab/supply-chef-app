/**
 * src/services/NotificationService.ts
 *
 * Fully typed against Database (supabase.ts).
 * Covers all 6 restaurant notification categories:
 *   order | stock | waste | marketing | system | alert
 *
 * Usage — factory helpers (call from anywhere in the app):
 *   NotificationService.notifyStock(base, 'critical_stock', { itemName: 'Salmon', ... }, item.id)
 *   NotificationService.notifyOrder(base, 'order_ready',   { orderNumber: '42', tableNumber: 3 })
 *   NotificationService.notifyAlert(base, 'temp_alert',    { temperature: 9 }, '/equipment/fridge')
 */

import { supabase } from '../../utils/supabase';
import { createLogger } from '../utils/logger';
import type { Database } from '../../types/supabase';

const logger = createLogger('NotificationService');

// ─── Row types straight from the generated schema ─────────────────────────────

type NotificationRow       = Database['public']['Tables']['notifications']['Row'];
type NotificationInsertRow = Database['public']['Tables']['notifications']['Insert'];

// ─── Strict domain types (narrowed from DB `string`) ─────────────────────────

export type NotificationCategory =
  | 'order' | 'stock' | 'waste' | 'marketing' | 'system' | 'alert' | 'other';

export type NotificationPriority = 'low' | 'medium' | 'high' | 'critical';

export type NotificationType =
  // ── Orders (maps to OrderStatus in supabase.ts) ──────────────────────────
  | 'order_placed'     // restaurant placed a new order
  | 'order_confirmed'  // supplier confirmed
  | 'order_ready'      // ready to serve / dispatch
  | 'order_delayed'    // kitchen / delivery delay
  | 'order_canceled'   // order_canceled
  | 'table_ready'      // dine-in table cleared
  // ── Stock (ties to inventory_items via item_id FK) ───────────────────────
  | 'low_stock'        // quantity < threshold
  | 'critical_stock'   // quantity < 20% of threshold
  | 'out_of_stock'     // quantity === 0
  | 'overstock'        // quantity > par_level * 2
  | 'expiring_soon'    // end_date within N days
  // ── Waste (ties to waste_logs) ───────────────────────────────────────────
  | 'waste_logged'             // single waste_log entry created
  | 'waste_threshold_exceeded' // daily total > configured %
  | 'spoilage_alert'           // waste_log.type === 'spoilage'
  // ── Marketing (campaigns) ────────────────────────────────────────────────
  | 'promo_active'     // campaign.status → 'active'
  | 'promo_expired'    // campaign.status → 'ended'
  | 'loyalty_reward'   // loyalty points issued
  | 'campaign_result'  // campaign insights ready
  // ── System (team / POS / platform) ──────────────────────────────────────
  | 'staff_clock_in'   // team_member clocked in
  | 'staff_clock_out'  // team_member clocked out
  | 'pos_sync_fail'    // POS webhook / sync error
  | 'system_update'    // platform update applied
  // ── Alerts (operational) ─────────────────────────────────────────────────
  | 'health_alert'     // HACCP / food safety issue
  | 'equipment_alert'  // equipment fault
  | 'temp_alert'       // fridge/freezer out of range
  | 'compliance_due'   // inspection / cert due
  | 'alert'            // generic alert
  // ── Fallback ─────────────────────────────────────────────────────────────
  | 'other';

/**
 * Typed payload matching the `payload` jsonb column.
 * All fields are optional — only relevant ones are populated per type.
 */
export interface NotificationPayload {
  // inventory / stock
  itemName?:        string;
  currentStock?:    number;
  minLevel?:        number;
  parLevel?:        number;
  unit?:            string;
  daysUntilExpiry?: number;
  // orders
  orderNumber?:     string;
  tableNumber?:     string | number;
  supplierName?:    string;
  // waste
  wasteAmount?:     number;
  // marketing
  promoName?:       string;
  campaignId?:      string;
  // system / staff
  staffName?:       string;
  // alerts
  temperature?:     number;
  equipmentName?:   string;
  // allow arbitrary extra fields from edge cases
  [key: string]: unknown;
}

/**
 * The typed Notification object used throughout the app.
 * Extends the raw DB Row with strict domain types.
 */
export interface Notification extends Omit<NotificationRow, 'type' | 'category' | 'priority'> {
  type:       NotificationType;
  category:   NotificationCategory;
  priority:   NotificationPriority;
  payload:    NotificationPayload | null;
  action_url: string | null;
}

/** Input shape for createNotification — omits DB-generated fields */
type CreateInput = Omit<Notification, 'id' | 'created_at'>;

// ─── Auto-resolve maps ────────────────────────────────────────────────────────
// These ensure category + priority are always consistent with type,
// so callers never have to think about it.

const TYPE_CATEGORY: Record<NotificationType, NotificationCategory> = {
  order_placed: 'order', order_confirmed: 'order', order_ready: 'order',
  order_delayed: 'order', order_canceled: 'order', table_ready: 'order',

  low_stock: 'stock', critical_stock: 'stock', out_of_stock: 'stock',
  overstock: 'stock', expiring_soon: 'stock',

  waste_logged: 'waste', waste_threshold_exceeded: 'waste', spoilage_alert: 'waste',

  promo_active: 'marketing', promo_expired: 'marketing',
  loyalty_reward: 'marketing', campaign_result: 'marketing',

  staff_clock_in: 'system', staff_clock_out: 'system',
  pos_sync_fail: 'system', system_update: 'system',

  health_alert: 'alert', equipment_alert: 'alert',
  temp_alert: 'alert', compliance_due: 'alert', alert: 'alert',

  other: 'other',
};

const TYPE_PRIORITY: Record<NotificationType, NotificationPriority> = {
  // critical — requires immediate attention
  critical_stock: 'critical', out_of_stock: 'critical',
  temp_alert: 'critical', health_alert: 'critical', pos_sync_fail: 'critical',

  // high — important, action needed soon
  low_stock: 'high', expiring_soon: 'high',
  order_placed: 'high', order_ready: 'high', order_delayed: 'high',
  waste_threshold_exceeded: 'high', equipment_alert: 'high', compliance_due: 'high',

  // medium — informational but actionable
  overstock: 'medium', spoilage_alert: 'medium',
  order_confirmed: 'medium', order_canceled: 'medium',
  waste_logged: 'medium', campaign_result: 'medium', alert: 'medium',

  // low — FYI
  promo_active: 'low', promo_expired: 'low',
  loyalty_reward: 'low', staff_clock_in: 'low',
  staff_clock_out: 'low', system_update: 'low', table_ready: 'low', other: 'low',
};

const resolveCategory = (type: NotificationType, override?: NotificationCategory) =>
  override ?? TYPE_CATEGORY[type] ?? 'other';

const resolvePriority = (type: NotificationType, override?: NotificationPriority) =>
  override ?? TYPE_PRIORITY[type] ?? 'medium';

// ─── Helper: cast raw DB row → typed Notification ────────────────────────────

const toNotification = (row: NotificationRow): Notification => ({
  ...row,
  type:       (row.type as NotificationType)            ?? 'other',
  category:   ((row as any).category as NotificationCategory) ?? 'other',
  priority:   ((row as any).priority as NotificationPriority) ?? 'medium',
  payload:    (row.payload as NotificationPayload | null) ?? null,
  action_url: (row as any).action_url ?? null,
});

// ─── Base fields required for every factory call ──────────────────────────────

type BaseInput = Pick<CreateInput, 'business_id' | 'user_id'>;

// ─── NotificationService ──────────────────────────────────────────────────────

export class NotificationService {

  // ── Queries ────────────────────────────────────────────────────────────

  /**
   * Fetch all notifications for a business.
   * Used by the Notifications page — returns all categories, all read states.
   *
   * @param businessId  - activeBusiness.id from BusinessContext
   * @param limit       - max rows (default 100)
   * @param includeRead - false = unread only (default true)
   * @param category    - filter to one tab category (optional)
   */
  static async getBusinessNotifications(
    businessId: string,
    limit = 100,
    includeRead = true,
    category?: NotificationCategory,
  ): Promise<Notification[]> {
    try {
      let q = supabase
        .from('notifications')
        .select('id, type, category, priority, title, message, created_at, read, action_url, item_id, payload')
        .eq('business_id', businessId);

      if (!includeRead) q = q.eq('read', false);
      if (category)      q = q.eq('category', category);

      const { data, error } = await q
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return (data as NotificationRow[]).map(toNotification);
    } catch (e) {
      logger.error('getBusinessNotifications:', e as Error);
      throw e;
    }
  }

  /**
   * Fetch notifications for a specific user.
   * Useful for per-user notification feeds in multi-staff scenarios.
   */
  static async getUserNotifications(
    userId: string,
    limit = 50,
    includeRead = true,
    category?: NotificationCategory,
  ): Promise<Notification[]> {
    try {
      let q = supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId);

      if (!includeRead) q = q.eq('read', false);
      if (category)      q = q.eq('category', category);

      const { data, error } = await q
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return (data as NotificationRow[]).map(toNotification);
    } catch (e) {
      logger.error('getUserNotifications:', e as Error);
      throw e;
    }
  }

  /**
   * Lightweight unread count — used for the nav badge.
   * HEAD query: no rows transferred.
   */
  static async getUnreadCount(userId: string): Promise<number> {
    try {
      const { count, error } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('read', false);

      if (error) throw error;
      return count ?? 0;
    } catch (e) {
      logger.error('getUnreadCount:', e as Error);
      throw e;
    }
  }

  // ── Mutations ──────────────────────────────────────────────────────────

  /** Mark a single notification as read (optimistic UI already done in page). */
  static async markAsRead(notificationId: string): Promise<Notification> {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .update({ read: true })
        .eq('id', notificationId)
        .select()
        .single();

      if (error) throw error;
      return toNotification(data as NotificationRow);
    } catch (e) {
      logger.error('markAsRead:', e as Error);
      throw e;
    }
  }

  /** Mark all unread notifications as read for a user. */
  static async markAllAsRead(userId: string): Promise<Notification[]> {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .update({ read: true })
        .eq('user_id', userId)
        .eq('read', false)
        .select();

      if (error) throw error;
      return (data as NotificationRow[]).map(toNotification);
    } catch (e) {
      logger.error('markAllAsRead:', e as Error);
      throw e;
    }
  }

  /** Permanently delete a notification. */
  static async deleteNotification(notificationId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('notifications')
        .delete()
        .eq('id', notificationId);

      if (error) throw error;
    } catch (e) {
      logger.error('deleteNotification:', e as Error);
      throw e;
    }
  }

  /**
   * Core insert — auto-resolves category + priority from type.
   * title + message are null by design: resolved via i18n on the frontend.
   */
  static async createNotification(input: CreateInput): Promise<Notification> {
    try {
      const row: NotificationInsertRow = {
        business_id: input.business_id,
        user_id:     input.user_id,
        type:        input.type,
        category:    resolveCategory(input.type, input.category) as string,
        priority:    resolvePriority(input.type, input.priority) as string,
        read:        input.read ?? false,
        item_id:     input.item_id ?? null,
        payload:     input.payload as Record<string, unknown> | null,
        title:       input.title   ?? null,
        message:     input.message ?? null,
        // action_url is in the DB after migration — cast via `any` until
        // supabase.ts is regenerated
        ...(input.action_url !== undefined ? { action_url: input.action_url } as any : {}),
      };

      const { data, error } = await supabase
        .from('notifications')
        .insert(row)
        .select()
        .single();

      if (error) throw error;
      return toNotification(data as NotificationRow);
    } catch (e) {
      logger.error('createNotification:', e as Error);
      throw e;
    }
  }

  // ── Real-time subscription ─────────────────────────────────────────────

  /**
   * Subscribe to live INSERT / UPDATE / DELETE for a user.
   *
   * Returns { unsubscribe } — call it in your useEffect cleanup:
   *   const sub = NotificationService.subscribeToNotifications(...)
   *   return () => sub.unsubscribe()
   */
  static subscribeToNotifications(
    userId:     string,
    businessId: string,
    onInsert:   (n: Notification) => void,
    onUpdate?:  (n: Notification) => void,
    onDelete?:  (id: string)      => void,
  ): { unsubscribe: () => void } {
    const channel = supabase
      .channel(`notifications_${userId}_${businessId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        p  => onInsert(toNotification(p.new as NotificationRow)),
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        p  => onUpdate?.(toNotification(p.new as NotificationRow)),
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        p  => onDelete?.(p.old.id as string),
      )
      .subscribe();

    return { unsubscribe: () => supabase.removeChannel(channel) };
  }

  // ── Factory helpers ────────────────────────────────────────────────────
  //
  // Call these from anywhere in the app.
  // category + priority are auto-resolved from type — never pass them manually.
  // title + message stay null — translated client-side via i18n + payload.
  //
  // Example callers:
  //   InventoryService  → notifyStock   (after quantity check)
  //   WasteService      → notifyWaste   (after waste_log insert)
  //   OrderService      → notifyOrder   (after order status change)
  //   CampaignService   → notifyMarketing
  //   StaffService      → notifySystem
  //   SensorService     → notifyAlert

  /**
   * Order status change.
   *
   * @example
   *   await NotificationService.notifyOrder(base, 'order_ready',
   *     { orderNumber: '1042', tableNumber: 4 }, '/orders/1042')
   */
  static notifyOrder(
    base:      BaseInput,
    type:      Extract<NotificationType, 'order_placed'|'order_confirmed'|'order_ready'|'order_delayed'|'order_canceled'|'table_ready'>,
    payload:   NotificationPayload,
    actionUrl = '/orders',
  ) {
    return this.createNotification({
      ...base, type, payload,
      category: 'order', priority: resolvePriority(type),
      title: null, message: null, read: false,
      action_url: actionUrl,
      item_id: null,
    });
  }

  /**
   * Inventory stock alert — pass itemId to link the inventory_items FK.
   *
   * @example
   *   await NotificationService.notifyStock(base, 'critical_stock',
   *     { itemName: 'Salmon', currentStock: 1, unit: 'kg', minLevel: 5 },
   *     inventoryItem.id)
   */
  static notifyStock(
    base:    BaseInput,
    type:    Extract<NotificationType, 'low_stock'|'critical_stock'|'out_of_stock'|'overstock'|'expiring_soon'>,
    payload: NotificationPayload,
    itemId?: string,              // inventory_items.id — populates item_id FK
  ) {
    return this.createNotification({
      ...base, type, payload,
      category: 'stock', priority: resolvePriority(type),
      title: null, message: null, read: false,
      action_url: '/inventory',
      item_id: itemId ?? null,
    });
  }

  /**
   * Waste event — optionally linked to an inventory_items row.
   *
   * @example
   *   await NotificationService.notifyWaste(base, 'spoilage_alert',
   *     { itemName: 'Lettuce', wasteAmount: 3, unit: 'kg' }, item.id)
   */
  static notifyWaste(
    base:    BaseInput,
    type:    Extract<NotificationType, 'waste_logged'|'waste_threshold_exceeded'|'spoilage_alert'>,
    payload: NotificationPayload,
    itemId?: string,
  ) {
    return this.createNotification({
      ...base, type, payload,
      category: 'waste', priority: resolvePriority(type),
      title: null, message: null, read: false,
      action_url: '/waste',
      item_id: itemId ?? null,
    });
  }

  /**
   * Marketing / campaign event.
   * campaignId in payload links back to campaigns.id for context.
   *
   * @example
   *   await NotificationService.notifyMarketing(base, 'promo_active',
   *     { promoName: 'Happy Hour', campaignId: campaign.id })
   */
  static notifyMarketing(
    base:    BaseInput,
    type:    Extract<NotificationType, 'promo_active'|'promo_expired'|'loyalty_reward'|'campaign_result'>,
    payload: NotificationPayload,
  ) {
    return this.createNotification({
      ...base, type, payload,
      category: 'marketing', priority: resolvePriority(type),
      title: null, message: null, read: false,
      action_url: '/marketing',
      item_id: null,
    });
  }

  /**
   * System / staff event.
   * staffName in payload comes from team_members.name.
   *
   * @example
   *   await NotificationService.notifySystem(base, 'staff_clock_in',
   *     { staffName: teamMember.name })
   *
   *   await NotificationService.notifySystem(base, 'pos_sync_fail', {},
   *     '/settings/pos')
   */
  static notifySystem(
    base:      BaseInput,
    type:      Extract<NotificationType, 'staff_clock_in'|'staff_clock_out'|'pos_sync_fail'|'system_update'>,
    payload:   NotificationPayload,
    actionUrl = '/settings',
  ) {
    return this.createNotification({
      ...base, type, payload,
      category: 'system', priority: resolvePriority(type),
      title: null, message: null, read: false,
      action_url: actionUrl,
      item_id: null,
    });
  }

  /**
   * Operational alert (HACCP, temperature, equipment, compliance).
   *
   * @example
   *   await NotificationService.notifyAlert(base, 'temp_alert',
   *     { temperature: 9, equipmentName: 'Walk-in Fridge' },
   *     '/equipment/fridge-1')
   */
  static notifyAlert(
    base:      BaseInput,
    type:      Extract<NotificationType, 'health_alert'|'equipment_alert'|'temp_alert'|'compliance_due'|'alert'>,
    payload:   NotificationPayload,
    actionUrl = '/alerts',
  ) {
    return this.createNotification({
      ...base, type, payload,
      category: 'alert', priority: resolvePriority(type),
      title: null, message: null, read: false,
      action_url: actionUrl,
      item_id: null,
    });
  }
}