import { z } from 'zod';

/**
 * Inventory item validation schema
 */
export const inventoryItemSchema = z.object({
  id: z.string().uuid().optional(),
  business_id: z.string().uuid(),
  name: z.string().min(1, 'Product name is required'),
  quantity: z.number().nonnegative('Quantity must be a non-negative number'),
  unit: z.string().min(1, 'Unit is required'),
  threshold: z.number().nonnegative('Threshold must be a non-negative number'),
  value: z.number().nonnegative('Value must be a non-negative number'),
  category: z.string().min(1, 'Category is required'),
  end_date: z.string().optional().nullable(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
  image: z.string().optional().nullable(),
  product_id: z.string().optional().nullable(),
  par_level: z.number().optional().nullable(),
  brand: z.string().optional().nullable(),
  status: z.string().optional().nullable(),
  minimum_order: z.string().optional().nullable(),
  item_id: z.string().uuid().optional().nullable(),
  storage_area_id: z.string().uuid().optional().nullable(),
  barcode: z.string().optional().nullable()
});

/**
 * Type definition for inventory item
 */
export type InventoryItem = z.infer<typeof inventoryItemSchema>;

/**
 * Validate if an item is a valid inventory item
 */
export function validateInventoryItem(item: unknown): item is InventoryItem {
  try {
    inventoryItemSchema.parse(item);
    return true;
  } catch (error) {
    return false;
  }
}
// src/lib/validations/inventory.ts
export const inventoryItemSchema = z.object({
  quantity: z.number({
    invalid_type_error: "Quantity must be a number",
    required_error: "Quantity is required"
  }).refine(v => !isNaN(v), "Invalid quantity value"),
  threshold: z.number({
    invalid_type_error: "Threshold must be a number",
    required_error: "Threshold is required"
  }).refine(v => !isNaN(v), "Invalid threshold value")
  // ... rest of schema ...
});
/**
 * Check if an inventory item is low on stock
 */
export function isLowStock(item: InventoryItem): boolean {
  return (
    typeof item === 'object' &&
    item !== null &&
    'quantity' in item &&
    'threshold' in item &&
    Number(item.quantity) < Number(item.threshold)
  );
}

/**
 * Validate stock count data
 */
export const stockCountSchema = z.object({
  business_id: z.string().uuid(),
  item_id: z.string().uuid(),
  storage_area_id: z.string().uuid(),
  quantity: z.number().nonnegative('Quantity must be a non-negative number'),
  counted_by: z.string().uuid().optional().nullable(),
  counted_at: z.string().optional(),
  metadata: z.any().optional()
});

/**
 * Validate waste log data
 */
export const wasteLogSchema = z.object({
  business_id: z.string().uuid(),
  item_id: z.string().uuid(),
  quantity: z.number().positive('Quantity must be a positive number'),
  value: z.number().nonnegative('Value must be a non-negative number'),
  type: z.enum(['expired', 'spoilage'], {
    errorMap: () => ({ message: 'Type must be either "expired" or "spoilage"' })
  }),
  date: z.string().optional()
});

/**
 * Validate inventory transaction data
 */
export const inventoryTransactionSchema = z.object({
  business_id: z.string().uuid(),
  item_id: z.string().uuid(),
  quantity: z.number(),
  transaction_type: z.enum(['purchase', 'sale', 'adjustment', 'waste', 'transfer'], {
    errorMap: () => ({ message: 'Invalid transaction type' })
  }),
  reference_id: z.string().uuid().optional().nullable(),
  reference_type: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  created_by: z.string().uuid().optional().nullable()
});

export default {
  validateInventoryItem,
  isLowStock,
  inventoryItemSchema,
  stockCountSchema,
  wasteLogSchema,
  inventoryTransactionSchema
};