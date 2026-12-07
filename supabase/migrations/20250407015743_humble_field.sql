-- Create a logging table for trigger actions if it doesn't exist
CREATE TABLE IF NOT EXISTS trigger_logs (
  id SERIAL PRIMARY KEY,
  trigger_name TEXT NOT NULL,
  table_name TEXT NOT NULL,
  action TEXT NOT NULL,
  record_id TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMPTz DEFAULT now()
);

-- Create indexes on trigger_logs for better query performance
CREATE INDEX IF NOT EXISTS trigger_logs_trigger_name_idx ON trigger_logs(trigger_name);
CREATE INDEX IF NOT EXISTS trigger_logs_table_name_idx ON trigger_logs(table_name);
CREATE INDEX IF NOT EXISTS trigger_logs_created_at_idx ON trigger_logs(created_at);

-- Remove any external_uuid columns from suppliers table
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'suppliers' AND column_name = 'external_uuid'
  ) THEN
    -- First remove any foreign key constraints that reference this column
    ALTER TABLE items DROP COLUMN IF EXISTS external_supplier_uuid;
    
    -- Then drop the column from suppliers
    ALTER TABLE suppliers DROP COLUMN external_uuid;
    
    -- Drop the index if it exists
    DROP INDEX IF EXISTS suppliers_external_uuid_idx;
  END IF;
END $$;

-- Simplify the sync_external_product_to_inventory function
CREATE OR REPLACE FUNCTION sync_external_product_to_inventory()
RETURNS TRIGGER AS $$
BEGIN
  -- Only sync external products with valid references
  IF NEW.is_external = true AND NEW.restaurant_id IS NOT NULL AND NEW.supplier_id IS NOT NULL THEN
    -- Insert into inventory_items
    INSERT INTO inventory_items (
      id, -- Add id here
      business_id,
      name,
      quantity,
      unit,
      threshold,
      value,
      category,
      image,
      product_id,
      brand,
      status,
      minimum_order,
      item_id -- This column holds the original items.id
    ) VALUES (
      NEW.id, -- Set id to NEW.id
      NEW.restaurant_id,
      NEW.name,
      0, -- Initial quantity is zero
      NEW.unit,
      0, -- Default threshold
      NEW.price,
      COALESCE(NEW.category, 'Uncategorized'),
      NEW.image,
      NEW.id::text, -- Use the item's id as the product_id
      NEW.brand,
      NEW.status,
      NEW.minimum_order,
      NEW.id
    );
    
    -- Log the action
    INSERT INTO trigger_logs (
      trigger_name,
      table_name,
      action,
      record_id,
      details
    ) VALUES (
      'sync_external_product_to_inventory',
      'items',
      'INSERT',
      NEW.id::text,
      jsonb_build_object(
        'restaurant_id', NEW.restaurant_id,
        'supplier_id', NEW.supplier_id,
        'name', NEW.name,
        'category', NEW.category
      )
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate the trigger
DROP TRIGGER IF EXISTS sync_external_product_after_insert ON items;
CREATE TRIGGER sync_external_product_after_insert
AFTER INSERT ON items
FOR EACH ROW
EXECUTE FUNCTION sync_external_product_to_inventory();

-- The trigger function to update inventory on order delivery (with logging)
CREATE OR REPLACE FUNCTION update_inventory_on_order_delivery()
RETURNS TRIGGER AS $$
DECLARE
  v_storage_area_id uuid; -- Changed from integer to uuid
  v_business_id uuid; -- Changed from integer to uuid
BEGIN
  -- Add logging to track execution
  RAISE NOTICE 'Trigger update_inventory_on_order_delivery (function) fired for order ID: %', NEW.id;

  -- The trigger definition (update_inventory_on_order_delivery_trigger) already handles the WHEN status = 'delivered' condition,
  -- so we don't strictly need the IF condition here, but keeping it for clarity and safety.
  IF NEW.status = 'delivered' THEN -- Simplified condition since trigger has WHEN clause
    RAISE NOTICE 'Order status is delivered. Processing inventory update.';
    v_business_id := NEW.business_id;
    
    -- Get the first storage area for this business
    SELECT id INTO v_storage_area_id 
    FROM storage_areas 
    WHERE business_id = v_business_id 
    ORDER BY created_at ASC 
    LIMIT 1;
    
    RAISE NOTICE 'Storage area found or determined: %', v_storage_area_id;

    -- If no storage area exists, create a default one
    IF v_storage_area_id IS NULL THEN
      RAISE NOTICE 'No storage area found, creating default.';
      INSERT INTO storage_areas (business_id, name, description)
      VALUES (v_business_id, 'Default Storage', 'Automatically created storage area')
      RETURNING id INTO v_storage_area_id;
       RAISE NOTICE 'Default storage area created with ID: %', v_storage_area_id;
    END IF;
    
    RAISE NOTICE 'Attempting to update inventory quantities.';
    -- Update inventory quantities directly
    UPDATE inventory_items ii
    SET quantity = ii.quantity + oi.quantity
    FROM order_items oi
    WHERE oi.order_id = NEW.id
    AND oi.product_id = ii.id; -- This condition matches the sync logic
    
    -- Check how many rows were updated
    GET DIAGNOSTICS v_row_count = ROW_COUNT;
    RAISE NOTICE 'Updated % rows in inventory_items', v_row_count;

    -- Record transaction
    -- Only insert transaction if inventory items were actually updated
    IF v_row_count > 0 THEN 
      RAISE NOTICE 'Inserting inventory transaction.';
       INSERT INTO inventory_transactions (
          business_id,
          item_id,
          quantity,
          transaction_type,
          reference_id,
          reference_type,
          notes
        ) VALUES (
          NEW.business_id,
          NULL, -- item_id can be null for order purchase transactions covering multiple items
          (SELECT SUM(quantity) FROM order_items WHERE order_id = NEW.id), -- Log total quantity for the order transaction
          'purchase',
          NEW.id,
          'order',
          'Order delivery from ' || (SELECT name FROM suppliers WHERE id = NEW.supplier_id)
        );
         RAISE NOTICE 'Inventory transaction inserted.';
    ELSE
       RAISE NOTICE 'No inventory items updated (% rows), skipping transaction insertion.', v_row_count;
    END IF;
    
    
    -- Log the action to trigger_logs table
    RAISE NOTICE 'Logging action to trigger_logs.';
    INSERT INTO trigger_logs (
      trigger_name,
      table_name,
      action,
      record_id,
      details
    ) VALUES (
      'update_inventory_on_order_delivery_trigger', -- Use the specific trigger name for logging
      'orders',
      'UPDATE',
      NEW.id::text,
      jsonb_build_object(
        'business_id', NEW.business_id,
        'supplier_id', NEW.supplier_id,
        'status', NEW.status,
        'storage_area_id', v_storage_area_id,
        'items_updated', v_row_count
      )
    );
     RAISE NOTICE 'Action logged to trigger_logs.';

  ELSE
     -- This ELSE block should ideally not be reached if the trigger has the WHEN clause, but keeping for clarity/debug
     RAISE NOTICE 'Order status not delivered (status: %). Skipping processing.', NEW.status;
  END IF;
  
  RAISE NOTICE 'Trigger update_inventory_on_order_delivery (function) finished.';
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop potentially conflicting generic UPDATE triggers
DROP TRIGGER IF EXISTS update_inventory_on_order_delivery ON orders;
DROP TRIGGER IF EXISTS trg_update_inventory_on_order_delivery ON orders;

-- Create or replace the specific trigger for delivered status updates with ENABLE ALWAYS
-- Note: The function name is update_inventory_on_order_delivery, but the trigger name is update_inventory_on_order_delivery_trigger
CREATE TRIGGER update_inventory_on_order_delivery_trigger
AFTER UPDATE OF status ON orders -- Specify UPDATE OF status
FOR EACH ROW
WHEN (NEW.status = 'delivered') -- Add the WHEN clause
ENABLE ALWAYS -- Ensure the trigger is always enabled
EXECUTE FUNCTION update_inventory_on_order_delivery();
