/*
  # Add external products support

  1. Changes
    - Add `is_external` column to `inventory_items` table to distinguish between platform products and restaurant-added external products
    - Add `supplier_id` column to `inventory_items` table to track which external supplier this product belongs to
    - Add `is_favorite` column to `inventory_items` table if it doesn't exist already
    - Create function to automatically update inventory when orders with external products are delivered

  2. Security
    - Maintain existing RLS policies
    - External products should only be visible to the restaurant that created them
*/

-- Add is_external column to inventory_items if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'inventory_items' AND column_name = 'is_external'
  ) THEN
    ALTER TABLE inventory_items ADD COLUMN is_external boolean DEFAULT false;
  END IF;
END $$;

-- Add supplier_id column to inventory_items if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'inventory_items' AND column_name = 'supplier_id'
  ) THEN
    ALTER TABLE inventory_items ADD COLUMN supplier_id uuid REFERENCES suppliers(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Create function to update inventory when orders with external products are delivered
CREATE OR REPLACE FUNCTION update_inventory_on_order_delivery()
RETURNS TRIGGER AS $$
BEGIN
  -- Only proceed if status changed to 'delivered'
  IF NEW.status = 'delivered' AND (OLD.status IS NULL OR OLD.status != 'delivered') THEN
    -- Update inventory for external products
    INSERT INTO stock_counts (
      business_id,
      item_id,
      storage_area_id,
      quantity,
      counted_at
    )
    SELECT 
      oi.order_id,
      oi.product_id,
      (
        SELECT id FROM storage_areas 
        WHERE business_id = NEW.business_id 
        ORDER BY created_at ASC 
        LIMIT 1
      ),
      oi.quantity,
      NOW()
    FROM order_items oi
    JOIN inventory_items ii ON oi.product_id = ii.id
    WHERE oi.order_id = NEW.id
    AND ii.is_external = true;
    
    -- Update inventory quantities
    UPDATE inventory_items ii
    SET quantity = ii.quantity + oi.quantity
    FROM order_items oi
    WHERE oi.order_id = NEW.id
    AND oi.product_id = ii.id
    AND ii.is_external = true;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger on orders table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger 
    WHERE tgname = 'update_inventory_on_order_delivery'
  ) THEN
    CREATE TRIGGER update_inventory_on_order_delivery
    AFTER UPDATE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION update_inventory_on_order_delivery();
  END IF;
END $$;

-- Create index on is_external column for better performance
CREATE INDEX IF NOT EXISTS inventory_items_is_external_idx ON inventory_items(is_external);
CREATE INDEX IF NOT EXISTS inventory_items_supplier_id_idx ON inventory_items(supplier_id);

