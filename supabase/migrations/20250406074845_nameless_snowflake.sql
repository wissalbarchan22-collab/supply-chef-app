/*
  # Remove external product columns from inventory_items table

  1. Changes
    - Remove `is_external` column from `inventory_items` table
    - Remove `supplier_id` column from `inventory_items` table
    - Remove `is_favorite` column from `inventory_items` table
    - Drop the function and trigger for updating inventory when orders are delivered

  2. Notes
    - Uses safe DROP IF EXISTS syntax to prevent errors if columns don't exist
    - Removes the trigger before dropping the function to avoid dependency issues
*/

-- Remove the trigger first to avoid dependency issues
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_trigger 
    WHERE tgname = 'update_inventory_on_order_delivery'
  ) THEN
    DROP TRIGGER IF EXISTS update_inventory_on_order_delivery ON orders;
  END IF;
END $$;

-- Drop the function
DROP FUNCTION IF EXISTS update_inventory_on_order_delivery();

-- Remove columns from inventory_items table
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'inventory_items' AND column_name = 'is_external'
  ) THEN
    ALTER TABLE inventory_items DROP COLUMN is_external;
  END IF;
END $$;

DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'inventory_items' AND column_name = 'supplier_id'
  ) THEN
    ALTER TABLE inventory_items DROP COLUMN supplier_id;
  END IF;
END $$;

DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'inventory_items' AND column_name = 'is_favorite'
  ) THEN
    ALTER TABLE inventory_items DROP COLUMN is_favorite;
  END IF;
END $$;

-- Drop the index if it exists
DROP INDEX IF EXISTS inventory_items_is_external_idx;
DROP INDEX IF EXISTS inventory_items_supplier_id_idx;
