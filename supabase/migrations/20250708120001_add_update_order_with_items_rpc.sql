CREATE OR REPLACE FUNCTION public.update_order_with_items(
  p_order_id uuid,
  p_order_data jsonb,
  p_items_data jsonb
)
RETURNS void AS $$
DECLARE
  item jsonb;
  v_product_id uuid;
  v_quantity integer;
  v_unit_price numeric;
  v_total_price numeric;
  v_subtotal numeric := 0;
  v_vat numeric := 0;
  v_total numeric := 0;
  v_product_tva numeric;
  v_item_total numeric;
  v_item_vat numeric;
BEGIN
  -- Delete existing order items
  DELETE FROM public.order_items WHERE order_id = p_order_id;

  -- Loop through the new/updated order items to calculate totals and insert them
  FOR item IN SELECT * FROM jsonb_array_elements(p_items_data)
  LOOP
    v_product_id := (item->>'product_id')::uuid;
    v_quantity := (item->>'quantity')::integer;

    SELECT price, tva INTO v_unit_price, v_product_tva
    FROM public.items
    WHERE id = v_product_id;
    
    v_item_total := v_quantity * v_unit_price;
    v_item_vat := v_item_total * (coalesce(v_product_tva, 0) / 100.0);

    v_subtotal := v_subtotal + v_item_total;
    v_vat := v_vat + v_item_vat;

    INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, total_price, product_tva)
    VALUES (
      p_order_id,
      v_product_id,
      v_quantity,
      v_unit_price,
      v_item_total,
      v_product_tva
    );
  END LOOP;

  v_total := v_subtotal + v_vat;

  -- Update the order details with the new calculated totals
  UPDATE public.orders
  SET
    delivery_date = (p_order_data->>'delivery_date')::date,
    delivery_time = (p_order_data->>'delivery_time')::time,
    note = p_order_data->>'note',
    subtotal = v_subtotal,
    vat = v_vat,
    total = v_total,
    status = 'pending' -- Reset status to 'pending' to require re-approval
  WHERE id = p_order_id;

END;
$$ LANGUAGE plpgsql;
