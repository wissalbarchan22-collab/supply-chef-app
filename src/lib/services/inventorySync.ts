import { supabase } from '../supabase';
import { createLogger } from '../utils/logger';
import { InventoryService } from './inventory';

const logger = createLogger('InventorySync');

// ─── Helper: resolve how many BASE units an ordered quantity represents ───────
// DB always stores in base units (e.g. Bottle).
// sub_unit holds the container name (e.g. "Packet").
// If the ordered unit is a container, multiply by pieces_per_packet.
async function resolveOrderedQtyToBaseUnits(
  inventoryItemId: string,
  orderedQty: number,
): Promise<number> {
  const { data: item } = await supabase
    .from('inventory_items')
    .select('unit, sub_unit, pieces_per_packet')
    .eq('id', inventoryItemId)
    .single();

  if (!item) return orderedQty;

  const piecesPerPacket = Number(item.pieces_per_packet) || 0;
  const subUnit         = item.sub_unit ?? '';
  const isContainer     = piecesPerPacket > 1 && !!subUnit;

  // sub_unit = "Packet" means the DB unit is "Bottle" and 1 Packet = piecesPerPacket Bottles
  return isContainer ? orderedQty * piecesPerPacket : orderedQty;
}

export class InventorySyncService {
  /**
   * Sync external product to inventory.
   * Called when a new external product is created.
   */
  static async syncExternalProductToInventory(productId: string) {
    try {
      const { data: product, error: productError } = await supabase
        .from('items')
        .select('*')
        .eq('id', productId)
        .single();

      if (productError) throw productError;

      if (!product.is_external || !product.restaurant_id) {
        logger.info(`Product ${productId} is not an external product, skipping sync`);
        return { success: false, message: 'Not an external product' };
      }

      const { data: existingItem, error: existingError } = await supabase
        .from('inventory_items')
        .select('id')
        .eq('business_id', product.restaurant_id)
        .eq('item_id', productId)
        .maybeSingle();

      if (existingError && existingError.code !== 'PGRST116') throw existingError;

      if (existingItem) {
        logger.info(`Inventory item already exists for product ${productId}, updating`);
        const { data: updatedItem, error: updateError } = await supabase
          .from('inventory_items')
          .update({
            name: product.name,
            unit: product.unit,
            value: product.price,
            category: product.category || 'Uncategorized',
            brand: product.brand,
            minimum_order: product.minimum_order,
            status: product.status,
          })
          .eq('id', existingItem.id)
          .select()
          .single();

        if (updateError) throw updateError;
        return { success: true, item: updatedItem };
      } else {
        logger.info(`Creating new inventory item for product ${productId}`);
        const inventoryItem = await InventoryService.findOrCreateInventoryItem(
          product.restaurant_id,
          {
            id: product.id,
            name: product.name,
            unit: product.unit,
            value: product.price,
            category: product.category,
            brand: product.brand,
            minimum_order: product.minimum_order,
          },
        );
        return { success: true, item: inventoryItem };
      }
    } catch (error) {
      logger.error(`Error syncing external product ${productId} to inventory:`, error as Error);
      throw error;
    }
  }

  /**
   * Update inventory on order delivery.
   * Called when an order is marked as delivered.
   *
   * FIX: item.quantity from order_items is in the ORDER unit (e.g. Packets).
   * The inventory always stores in BASE units (e.g. Bottles).
   * We must multiply by pieces_per_packet before adding to inventory.
   */
  static async updateInventoryOnOrderDelivery(orderId: string) {
    try {
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .select(`
          id,
          business_id,
          status,
          order_items (
            id,
            product_id,
            quantity
          )
        `)
        .eq('id', orderId)
        .single();

      if (orderError) throw orderError;

      if (order.status !== 'delivered') {
        logger.info(`Order ${orderId} is not delivered, skipping inventory update`);
        return { success: false, message: 'Order is not delivered' };
      }

      for (const item of order.order_items) {
        const { data: inventoryItem, error: itemError } = await supabase
          .from('inventory_items')
          .select('id, quantity, unit, sub_unit, pieces_per_packet')
          .eq('id', item.product_id)
          .single();

        if (itemError || !inventoryItem) {
          logger.error(`Error getting inventory item for product ${item.product_id}:`, itemError);
          continue;
        }

        // ✅ Convert ordered quantity (Packets) → stored base units (Bottles)
        const piecesPerPacket = Number(inventoryItem.pieces_per_packet) || 0;
        const subUnit         = inventoryItem.sub_unit ?? '';
        const isContainer     = piecesPerPacket > 1 && !!subUnit;
        const qtyInBaseUnits  = isContainer ? item.quantity * piecesPerPacket : item.quantity;

        const newQuantity = inventoryItem.quantity + qtyInBaseUnits;

        const { error: updateError } = await supabase
          .from('inventory_items')
          .update({ quantity: newQuantity })
          .eq('id', inventoryItem.id);

        if (updateError) {
          logger.error(`Error updating inventory quantity for item ${inventoryItem.id}:`, updateError);
          continue;
        }

        logger.info(
          `Updated inventory for item ${inventoryItem.id}: ` +
          `${inventoryItem.quantity} -> ${newQuantity} ` +
          `(ordered ${item.quantity}${isContainer ? ` × ${piecesPerPacket} = ${qtyInBaseUnits}` : ''} ${inventoryItem.unit})`,
        );

        // Record stock count (quantity stored in base units)
        await InventoryService.recordStockCount(
          order.business_id,
          inventoryItem.id,
          qtyInBaseUnits,
          'delivery',
          orderId,
        );
      }

      return { success: true };
    } catch (error) {
      logger.error(`Error updating inventory from order ${orderId}:`, error as Error);
      throw error;
    }
  }

  static async setupDatabaseTriggers() {
    try {
      logger.info('Database triggers for inventory sync should be set up in migrations');
      return { success: true };
    } catch (error) {
      logger.error('Error setting up database triggers:', error as Error);
      throw error;
    }
  }
}