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
