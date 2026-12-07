import { supabase } from '../supabase'
import type {
  OrderGuideItem,
  SupplierOrderGuideItem,
  UpsertOrderGuideItemPayload,
  BulkOrderGuideItem,
} from '../types/orderGuide.types'

// ============================================================
// CUSTOMER SIDE
// ============================================================

/**
 * Fetch the order guide for a customer from a specific supplier.
 * Returns all visible items with resolved prices (custom ?? catalog).
 *
 * Used on: Customer's "Order Guide" screen
 */
export async function getOrderGuide(
  supplierBusinessId: string,
  customerBusinessId: string
): Promise<OrderGuideItem[]> {
  const { data, error } = await supabase.rpc('get_order_guide', {
    p_supplier_business_id: supplierBusinessId,
    p_customer_business_id: customerBusinessId,
  })

  if (error) throw error
  return data as OrderGuideItem[]
}

// ============================================================
// SUPPLIER SIDE — READ
// ============================================================

/**
 * Fetch ALL catalog items for a supplier, enriched with
 * any existing overrides for a specific customer.
 *
 * Used on: Supplier's "Edit Order Guide" screen
 * Shows every product (including hidden ones) so supplier can toggle them.
 */
export async function getSupplierOrderGuideForCustomer(
  supplierBusinessId: string,
  customerBusinessId: string
): Promise<SupplierOrderGuideItem[]> {
  // 1. Get the supplier record linked to this business
  const { data: supplierData, error: supplierError } = await supabase
    .from('suppliers')
    .select('id')
    .eq('business_id', supplierBusinessId)
    .single()

  if (supplierError) throw supplierError

  // 2. Fetch all active catalog items for this supplier
  const { data: items, error: itemsError } = await supabase
    .from('items')
    .select('id, name, category, brand, unit, sub_unit, image, price, minimum_order, status')
    .eq('supplier_id', supplierData.id)
    .neq('status', 'archived')
    .order('category', { ascending: true })
    .order('name', { ascending: true })

  if (itemsError) throw itemsError

  // 3. Fetch existing overrides for this customer
  const { data: overrides, error: overridesError } = await supabase
    .from('order_guide_items')
    .select('item_id, is_visible, custom_price, custom_min_order')
    .eq('supplier_business_id', supplierBusinessId)
    .eq('customer_business_id', customerBusinessId)

  if (overridesError) throw overridesError

  // 4. Merge: build a lookup map from overrides
  const overrideMap = new Map(
    (overrides ?? []).map((o) => [o.item_id, o])
  )

  // 5. Return merged result
  return (items ?? []).map((item) => {
    const override = overrideMap.get(item.id)
    return {
      item_id: item.id,
      name: item.name,
      category: item.category,
      brand: item.brand,
      unit: item.unit,
      image: item.image,
      catalog_price: item.price,
      catalog_min_order: item.minimum_order,
      is_visible: override ? override.is_visible : true,
      custom_price: override?.custom_price ?? null,
      custom_min_order: override?.custom_min_order ?? null,
      is_customized: !!override,
    } satisfies SupplierOrderGuideItem
  })
}

/**
 * Get the list of customers (businesses) this supplier has a relationship with.
 * Used to let the supplier pick which customer's order guide to edit.
 */
export async function getSupplierCustomers(supplierBusinessId: string) {
  const { data, error } = await supabase
    .from('supplier_customer_relationships')
    .select(`
      customer_business_id,
      relationship,
      businesses:customer_business_id (
        id,
        name,
        logo_url,
        city,
        type
      )
    `)
    .eq('supplier_business_id', supplierBusinessId)

  if (error) throw error
  return data ?? []
}

// ============================================================
// SUPPLIER SIDE — WRITE
// ============================================================

/**
 * Toggle visibility of a single item for a customer.
 * Hides or shows the item in that customer's order guide.
 */
export async function toggleOrderGuideItemVisibility(
  supplierBusinessId: string,
  customerBusinessId: string,
  itemId: string,
  isVisible: boolean
): Promise<void> {
  const { error } = await supabase.rpc('upsert_order_guide_item', {
    p_supplier_business_id: supplierBusinessId,
    p_customer_business_id: customerBusinessId,
    p_item_id: itemId,
    p_is_visible: isVisible,
    p_custom_price: null,
    p_custom_min_order: null,
    p_reset: false,
  })

  if (error) throw error
}

/**
 * Set a custom price for an item for a specific customer.
 * Pass null to revert to catalog price.
 */
export async function setOrderGuideItemPrice(
  supplierBusinessId: string,
  customerBusinessId: string,
  itemId: string,
  customPrice: number | null
): Promise<void> {
  // If resetting price AND item is visible with no min_order override → clean up row
  const shouldReset = customPrice === null

  const { error } = await supabase.rpc('upsert_order_guide_item', {
    p_supplier_business_id: supplierBusinessId,
    p_customer_business_id: customerBusinessId,
    p_item_id: itemId,
    p_is_visible: true,
    p_custom_price: customPrice,
    p_custom_min_order: null,
    p_reset: false,
  })

  if (error) throw error
}

/**
 * Upsert a full override for one item (visibility + price + min order).
 */
export async function upsertOrderGuideItem(
  payload: UpsertOrderGuideItemPayload
): Promise<void> {
  const { error } = await supabase.rpc('upsert_order_guide_item', {
    p_supplier_business_id: payload.supplier_business_id,
    p_customer_business_id: payload.customer_business_id,
    p_item_id: payload.item_id,
    p_is_visible: payload.is_visible ?? true,
    p_custom_price: payload.custom_price ?? null,
    p_custom_min_order: payload.custom_min_order ?? null,
    p_reset: payload.reset ?? false,
  })

  if (error) throw error
}

/**
 * Reset a single item back to catalog defaults.
 * Deletes the override row entirely.
 */
export async function resetOrderGuideItem(
  supplierBusinessId: string,
  customerBusinessId: string,
  itemId: string
): Promise<void> {
  const { error } = await supabase
    .from('order_guide_items')
    .delete()
    .eq('supplier_business_id', supplierBusinessId)
    .eq('customer_business_id', customerBusinessId)
    .eq('item_id', itemId)

  if (error) throw error
}

/**
 * Save the entire order guide for a customer in one call.
 * Used when supplier hits "Save" after editing the full list.
 *
 * Internally calls bulk_update_order_guide DB function.
 */
export async function bulkUpdateOrderGuide(
  supplierBusinessId: string,
  customerBusinessId: string,
  items: BulkOrderGuideItem[]
): Promise<void> {
  const { error } = await supabase.rpc('bulk_update_order_guide', {
    p_supplier_business_id: supplierBusinessId,
    p_customer_business_id: customerBusinessId,
    p_items: JSON.stringify(items),
  })

  if (error) throw error
}

/**
 * Reset the ENTIRE order guide for a customer.
 * Deletes all override rows → everything falls back to catalog defaults.
 */
export async function resetFullOrderGuide(
  supplierBusinessId: string,
  customerBusinessId: string
): Promise<void> {
  const { error } = await supabase
    .from('order_guide_items')
    .delete()
    .eq('supplier_business_id', supplierBusinessId)
    .eq('customer_business_id', customerBusinessId)

  if (error) throw error
}