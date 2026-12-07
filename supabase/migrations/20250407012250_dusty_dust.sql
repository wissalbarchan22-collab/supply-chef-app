-- Create a logging table for trigger actions
CREATE TABLE IF NOT EXISTS trigger_logs (
  id SERIAL PRIMARY KEY,
  trigger_name TEXT NOT NULL,
  table_name TEXT NOT NULL,
  action TEXT NOT NULL,
  record_id TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create index on trigger_logs for better query performance
CREATE INDEX IF NOT EXISTS trigger_logs_trigger_name_idx ON trigger_logs(trigger_name);
CREATE INDEX IF NOT EXISTS trigger_logs_table_name_idx ON trigger_logs(table_name);
CREATE INDEX IF NOT EXISTS trigger_logs_created_at_idx ON trigger_logs(created_at);

-- Remove external_uuid from suppliers table if it exists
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

-- Drop the ensure_supplier_external_uuid trigger if it exists
DROP TRIGGER IF EXISTS ensure_supplier_external_uuid_trigger ON suppliers;

-- Drop the ensure_supplier_external_uuid function if it exists
DROP FUNCTION IF EXISTS ensure_supplier_external_uuid();

-- Simplify the sync_external_product_to_inventory function
CREATE OR REPLACE FUNCTION sync_external_product_to_inventory()
RETURNS TRIGGER AS $$
BEGIN
  -- Only sync external products
  IF NEW.is_external = true AND NEW.restaurant_id IS NOT NULL THEN
    -- Insert into inventory_items
    INSERT INTO inventory_items (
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
      item_id
    ) VALUES (
      NEW.restaurant_id,
      NEW.name,
      0, -- Initial quantity is zero
      NEW.unit,
      0, -- Default threshold
      NEW.price,
      COALESCE(NEW.category, 'Uncategorized'),
      NEW.image,
      NEW.id::text, -- Use the items id as the product_id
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

-- Simplify the update_inventory_on_order_delivery function
CREATE OR REPLACE FUNCTION update_inventory_on_order_delivery()
RETURNS TRIGGER AS $$
DECLARE
  v_storage_area_id uuid;
  v_business_id uuid;
  v_team_member_id uuid; -- Declare variable for team_member.id
BEGIN
  -- Only proceed if status changed to 'delivered'
  IF NEW.status = 'delivered' AND (OLD.status IS NULL OR OLD.status != 'delivered') THEN
    v_business_id := NEW.business_id;

    -- Get the first storage area for this business
    SELECT id INTO v_storage_area_id 
    FROM storage_areas 
    WHERE business_id = v_business_id 
    ORDER BY created_at ASC 
    LIMIT 1;

    -- If no storage area exists, create a default one
    IF v_storage_area_id IS NULL THEN
      INSERT INTO storage_areas (business_id, name, description)
      VALUES (v_business_id, 'Default Storage', 'Automatically created storage area')
      RETURNING id INTO v_storage_area_id;
    END IF;

    -- *** Get the team_member_id using the user_id from the order and the business_id ***
    SELECT id INTO v_team_member_id
    FROM team_members
    WHERE user_id = NEW.user_id AND business_id = v_business_id;
    -- *** End of getting team_member_id ***

    -- *** Add check: Only insert into stock_counts if a team_member_id was found ***
    IF v_team_member_id IS NOT NULL THEN
      -- Create stock count records for delivered items
      INSERT INTO stock_counts (
        business_id,
        item_id,
        storage_area_id,
        quantity,
        counted_at,
        counted_by -- This column expects team_member.id
      )
      SELECT 
        v_business_id,
        ii.id,
        v_storage_area_id,
        oi.quantity,
        NOW(),
        v_team_member_id -- Use the retrieved team_member.id
      FROM order_items oi
      JOIN inventory_items ii ON oi.product_id = ii.id
      WHERE oi.order_id = NEW.id;
    ELSE
        -- Log a warning if team_member_id is not found, so you can investigate data
        INSERT INTO trigger_logs (
            trigger_name,
            table_name,
            action,
            record_id,
            details
        ) VALUES (
            'update_inventory_on_order_delivery',
            'orders',
            'WARNING',
            NEW.id::text,
            jsonb_build_object(
                'message', 'Team member not found for user_id and business_id, skipping stock_counts insert',
                'order_user_id', NEW.user_id,
                'order_business_id', NEW.business_id
            )
        );
    END IF;
    -- *** End of Add check ***


    -- Update inventory quantities
    UPDATE inventory_items ii
    SET quantity = ii.quantity + oi.quantity
    FROM order_items oi
    WHERE oi.order_id = NEW.id
      AND oi.product_id = ii.id;

    -- Log the action (original log remains, but add conditional logging above)
    INSERT INTO trigger_logs (
      trigger_name,
      table_name,
      action,
      record_id,
      details
    ) VALUES (
      'update_inventory_on_order_delivery',
      'orders',
      'UPDATE',
      NEW.id::text,
      jsonb_build_object(
        'business_id', NEW.business_id,
        'supplier_id', NEW.supplier_id,
        'status', NEW.status,
        'storage_area_id', v_storage_area_id
      )
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate the trigger
DROP TRIGGER IF EXISTS update_inventory_on_order_delivery ON orders;
CREATE TRIGGER update_inventory_on_order_delivery
AFTER UPDATE ON orders
FOR EACH ROW
EXECUTE FUNCTION update_inventory_on_order_delivery();

-- Simplify the update_order_status_from_message function
CREATE OR REPLACE FUNCTION update_order_status_from_message()
RETURNS TRIGGER AS $$
DECLARE
  v_business_id uuid;
  v_supplier_id uuid;
  v_keyword text;
  v_status text;
  v_order_id uuid;
  v_button_id text;
BEGIN
  -- Only process inbound messages
  IF NEW.direction != 'inbound' THEN
    RETURN NEW;
  END IF;

  -- Get conversation details
  SELECT business_id, supplier_id INTO v_business_id, v_supplier_id
  FROM conversations
  WHERE id = NEW.conversation_id;

  -- Check if this is a button response
  IF NEW.metadata IS NOT NULL AND NEW.metadata->>'buttonResponse' IS NOT NULL THEN
    v_button_id := NEW.metadata->'buttonResponse'->>'id';

    -- Map button ID directly to status
    IF v_button_id = 'confirmed' THEN
      v_status := 'confirmed';
    ELSIF v_button_id = 'canceled' THEN
      v_status := 'canceled';
    ELSIF v_button_id = 'delivered' THEN
      v_status := 'delivered';
    END IF;
  ELSE
    -- Check if message contains any status keywords
    SELECT keyword, status INTO v_keyword, v_status
    FROM order_status_keywords
    WHERE business_id = v_business_id
      AND NEW.content ILIKE '%' || keyword || '%'
    LIMIT 1;
  END IF;

  -- If a status was determined, update the most recent order
  IF v_status IS NOT NULL THEN
    -- Find the most recent order for this supplier
    SELECT id INTO v_order_id
    FROM orders
    WHERE business_id = v_business_id
      AND supplier_id = v_supplier_id
      AND status != 'delivered' -- Don't update already delivered orders
    ORDER BY created_at DESC
    LIMIT 1;

    -- Update the order status
    IF v_order_id IS NOT NULL THEN
      UPDATE orders
      SET status = v_status
      WHERE id = v_order_id;

      -- Create a notification about the status change
      INSERT INTO notifications (
        business_id,
        user_id,
        title,
        message,
        type,
        read
      )
      SELECT
        v_business_id,
        user_id,
        'Order Status Updated',
        'Order #' || substring(v_order_id::text, 1, 8) || ' status changed to ' || v_status,
        'order_update',
        false
      FROM businesses
      WHERE id = v_business_id;

      -- Log the action
      INSERT INTO trigger_logs (
        trigger_name,
        table_name,
        action,
        record_id,
        details
      ) VALUES (
        'update_order_status_from_message',
        'external_message_logs',
        'UPDATE_ORDER',
        NEW.id::text,
        jsonb_build_object(
          'business_id', v_business_id,
          'supplier_id', v_supplier_id,
          'order_id', v_order_id,
          'new_status', v_status,
          'keyword', v_keyword,
          'button_id', v_button_id
        )
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate the trigger
DROP TRIGGER IF EXISTS update_order_status_after_message_insert ON external_message_logs;
CREATE TRIGGER update_order_status_after_message_insert
AFTER INSERT ON external_message_logs
FOR EACH ROW
EXECUTE FUNCTION update_order_status_from_message();
