CREATE OR REPLACE FUNCTION public.create_order_with_items(
  order_data jsonb,
  items_data jsonb
)
RETURNS uuid AS $$
DECLARE
  new_order_id uuid;
  v_subtotal numeric := 0;
  v_vat numeric := 0;
  v_total numeric := 0;
  item jsonb;
  v_product_price numeric;
  v_product_tva numeric;
  v_item_total numeric;
  v_item_vat numeric;
BEGIN
  -- Insert the order and get the new ID
  INSERT INTO public.orders (
    business_id,
    supplier_id,
    status,
    delivery_date,
    delivery_time,
    note,
    subtotal,
    vat,
    total
  )
  VALUES (
    (order_data->>'business_id')::uuid,
    (order_data->>'supplier_id')::uuid,
    'pending', -- Always set to pending on creation
    (order_data->>'delivery_date')::date,
    (order_data->>'delivery_time')::time,
    order_data->>'note',
    0, -- Placeholder
    0, -- Placeholder
    0 -- Placeholder
  ) RETURNING id INTO new_order_id;

  -- Loop through items to calculate totals and insert order_items
  FOR item IN SELECT * FROM jsonb_array_elements(items_data)
  LOOP
    SELECT price, tva INTO v_product_price, v_product_tva
    FROM public.items
    WHERE id = (item->>'productId')::uuid;

    v_item_total := (item->>'quantity')::numeric * v_product_price;
    v_item_vat := v_item_total * (coalesce(v_product_tva, 0) / 100.0);

    v_subtotal := v_subtotal + v_item_total;
    v_vat := v_vat + v_item_vat;

    INSERT INTO public.order_items (
      order_id,
      product_id,
      quantity,
      unit_price,
      total_price,
      product_tva
    )
    VALUES (
      new_order_id,
      (item->>'productId')::uuid,
      (item->>'quantity')::numeric,
      v_product_price,
      v_item_total,
      v_product_tva
    );
  END LOOP;

  v_total := v_subtotal + v_vat;

  -- Update the order with calculated totals
  UPDATE public.orders
  SET
    subtotal = v_subtotal,
    vat = v_vat,
    total = v_total
  WHERE id = new_order_id;

  RETURN new_order_id;
END;
$$ LANGUAGE plpgsql;
