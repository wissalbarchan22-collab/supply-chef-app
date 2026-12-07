// ============================================================
// Order Guide Types
// ============================================================

/**
 * A single item as returned by get_order_guide().
 * Merges catalog defaults with per-customer overrides.
 */
export interface OrderGuideItem {
    item_id: string
    name: string
    category: string | null
    brand: string | null
    unit: string
    sub_unit: string | null
    image: string | null
    barcode: string | null
    description: string | null
    tva: number | null
    pieces_per_packet: number | null
    is_favorite: boolean
    status: string | null
  
    // Resolved values (custom override ?? catalog default)
    display_price: number
    display_min_order: string | null
  
    // Raw override data (null = not customized, inherits catalog)
    is_customized: boolean
    custom_price: number | null
    custom_min_order: string | null
    is_visible: boolean
  }
  
  /**
   * The shape of a row in order_guide_items table
   */
  export interface OrderGuideItemRow {
    id: string
    supplier_business_id: string
    customer_business_id: string
    item_id: string
    is_visible: boolean
    custom_price: number | null
    custom_min_order: string | null
    created_at: string
    updated_at: string
  }
  
  /**
   * Payload for upserting a single item override
   */
  export interface UpsertOrderGuideItemPayload {
    supplier_business_id: string
    customer_business_id: string
    item_id: string
    is_visible?: boolean
    custom_price?: number | null
    custom_min_order?: string | null
    reset?: boolean  // true = delete override, revert to catalog
  }
  
  /**
   * Payload for bulk saving the order guide
   */
  export interface BulkUpdateOrderGuidePayload {
    supplier_business_id: string
    customer_business_id: string
    items: BulkOrderGuideItem[]
  }
  
  export interface BulkOrderGuideItem {
    item_id: string
    is_visible: boolean
    custom_price: number | null
    custom_min_order: string | null
  }
  
  /**
   * Supplier's view: catalog item enriched with any existing override
   */
  export interface SupplierOrderGuideItem {
    item_id: string
    name: string
    category: string | null
    brand: string | null
    unit: string
    image: string | null
    catalog_price: number        // original price from items table
    catalog_min_order: string | null
  
    // Current override state (editable by supplier)
    is_visible: boolean
    custom_price: number | null  // null = using catalog price
    custom_min_order: string | null
  
    is_customized: boolean       // true = has an override row
  }