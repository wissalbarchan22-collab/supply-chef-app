CREATE OR REPLACE FUNCTION update_inventory_on_order_delivery()
RETURNS TRIGGER AS $$
DECLARE
  item_record RECORD;
  inventory_item_id uuid;
  current_quantity numeric;
  new_quantity numeric;
BEGIN
  -- Log that the trigger was fired
  INSERT INTO trigger_logs (
    trigger_name,
    table_name,
    action,
    record_id,
    details
  ) VALUES (
    'update_inventory_on_order_delivery',
    'orders',
    'TRIGGER_FIRED',
    NEW.id::text,
    jsonb_build_object(
      'old_status', OLD.status,
      'new_status', NEW.status,
      'message', 'Trigger fired for order update'
    )
  );

  -- Only proceed if status changed to delivered AND not already updated
  IF OLD.status IS DISTINCT FROM NEW.status 
     AND NEW.status = 'delivered' 
     AND COALESCE(NEW.inventory_updated, false) = false THEN

    -- Log the transition
    INSERT INTO trigger_logs (
      trigger_name,
      table_name,
      action,
      record_id,
      details
    ) VALUES (
      'update_inventory_on_order_delivery',
      'orders',
      'STATUS_DELIVERED_TRANSITION',
      NEW.id::text,
      jsonb_build_object(
        'old_status', OLD.status,
        'new_status', NEW.status,
        'message', 'Order status transitioned to delivered'
      )
    );

    -- Loop through each order item
    FOR item_record IN 
      SELECT oi.product_id, oi.quantity 
      FROM order_items oi 
      WHERE oi.order_id = NEW.id
    LOOP
      -- Get inventory item
      SELECT id, quantity INTO inventory_item_id, current_quantity
      FROM inventory_items
      WHERE item_id = item_record.product_id
        AND business_id = NEW.business_id;

      IF FOUND THEN
        new_quantity := current_quantity + item_record.quantity;

        UPDATE inventory_items
        SET quantity = new_quantity
        WHERE id = inventory_item_id;

        -- Record the transaction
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
          item_record.product_id,
          item_record.quantity,
          'purchase',
          NEW.id,
          'order',
          'Order delivery from ' || supplier_name
        );

        -- Log success
        INSERT INTO trigger_logs (
          trigger_name,
          table_name,
          action,
          record_id,
          details
        ) VALUES (
          'update_inventory_on_order_delivery',
          'inventory_items',
          'QUANTITY_UPDATED',
          inventory_item_id::text,
          jsonb_build_object(
            'order_id', NEW.id,
            'product_id', item_record.product_id,
            'quantity_added', item_record.quantity,
            'old_quantity', current_quantity,
            'new_quantity', new_quantity
          )
        );
      ELSE
        -- Log missing inventory item
        INSERT INTO trigger_logs (
          trigger_name,
          table_name,
          action,
          record_id,
          details
        ) VALUES (
          'update_inventory_on_order_delivery',
          'inventory_items',
          'NO_MATCH',
          NEW.id::text,
          jsonb_build_object(
            'order_id', NEW.id,
            'product_id', item_record.product_id,
            'message', 'No matching inventory_item found'
          )
        );
      END IF;
    END LOOP;

    -- Mark order as updated
    UPDATE orders
    SET inventory_updated = true
    WHERE id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
