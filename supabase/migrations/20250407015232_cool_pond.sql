-- Create a logging table for trigger actions if it doesn't exist
CREATE TABLE IF NOT EXISTS trigger_logs (
  id SERIAL PRIMARY KEY,
  trigger_name TEXT NOT NULL,
  table_name TEXT NOT NULL,
  action TEXT NOT NULL,
  record_id TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create indexes on trigger_logs for better query performance
CREATE INDEX IF NOT EXISTS trigger_logs_trigger_name_idx ON trigger_logs(trigger_name);
CREATE INDEX IF NOT EXISTS trigger_logs_table_name_idx ON trigger_logs(table_name);
CREATE INDEX IF NOT EXISTS trigger_logs_created_at_idx ON trigger_logs(created_at);

-- Simplify the sync_external_product_to_inventory function
CREATE OR REPLACE FUNCTION sync_external_product_to_inventory()
RETURNS TRIGGER AS $$
BEGIN
  -- Only sync external products
  IF NEW.is_external = true AND NEW.restaurant_id IS NOT NULL AND NEW.supplier_id IS NOT NULL THEN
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

-- Create a stored procedure for creating orders with proper validation
CREATE OR REPLACE FUNCTION create_order(
  p_business_id UUID,
  p_supplier_id UUID,
  p_delivery_date TIMESTAMPTZ,
  p_delivery_time TEXT,
  p_subtotal NUMERIC,
  p_vat NUMERIC,
  p_total NUMERIC,
  p_note TEXT,
  p_items JSONB
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_order_id UUID;
  v_item JSONB;
  v_order JSONB;
BEGIN
  -- Validate required parameters
  IF p_business_id IS NULL THEN
    RAISE EXCEPTION 'Business ID is required';
  END IF;

  IF p_supplier_id IS NULL THEN
    RAISE EXCEPTION 'Supplier ID is required';
  END IF;

  -- Insert the order
  INSERT INTO orders (
    business_id,
    supplier_id,
    delivery_date,
    delivery_time,
    subtotal,
    vat,
    total,
    note,
    status
  ) VALUES (
    p_business_id,
    p_supplier_id,
    p_delivery_date,
    p_delivery_time,
    p_subtotal,
    p_vat,
    p_total,
    p_note,
    'pending'
  ) RETURNING id INTO v_order_id;

  -- Insert order items
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    INSERT INTO order_items (
      order_id,
      product_id,
      quantity,
      unit_price,
      total_price
    ) VALUES (
      v_order_id,
      (v_item->>'product_id')::UUID,
      (v_item->>'quantity')::NUMERIC,
      (v_item->>'unit_price')::NUMERIC,
      (v_item->>'total_price')::NUMERIC
    );
  END LOOP;

  -- Log the action
  INSERT INTO trigger_logs (
    trigger_name,
    table_name,
    action,
    record_id,
    details
  ) VALUES (
    'create_order',
    'orders',
    'CREATE',
    v_order_id::TEXT,
    jsonb_build_object(
      'business_id', p_business_id,
      'supplier_id', p_supplier_id,
      'delivery_date', p_delivery_date,
      'total', p_total,
      'item_count', jsonb_array_length(p_items)
    )
  );

  -- Return the created order
  SELECT row_to_json(o)::JSONB INTO v_order
  FROM (
    SELECT 
      o.*,
      (
        SELECT json_agg(row_to_json(oi))
        FROM (
          SELECT oi.*
          FROM order_items oi
          WHERE oi.order_id = o.id
        ) oi
      ) AS items
    FROM orders o
    WHERE o.id = v_order_id
  ) o;
  
  RETURN v_order;
END;
$$;
