-- Check if the column already exists
ALTER TABLE IF EXISTS order_items
ADD COLUMN IF NOT EXISTS is_in_stock BOOLEAN DEFAULT TRUE;
-- Update existing rows
UPDATE order_items
SET is_in_stock = EXISTS (
    SELECT 1
    FROM inventory_items
    WHERE inventory_items.id = order_items.product_id
);
