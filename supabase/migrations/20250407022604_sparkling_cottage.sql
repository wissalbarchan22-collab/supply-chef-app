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

-- Improve the sync_external_product_to_inventory function with better error handling
CREATE OR REPLACE FUNCTION sync_external_product_to_inventory()
RETURNS TRIGGER AS $$
BEGIN
  -- Only sync external products with valid references
  IF NEW.is_external = true AND NEW.restaurant_id IS NOT NULL AND NEW.supplier_id IS NOT NULL THEN
    -- Insert into inventory_items
    BEGIN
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
    EXCEPTION WHEN OTHERS THEN
      -- Log the error but don't fail the transaction
      INSERT INTO trigger_logs (
        trigger_name,
        table_name,
        action,
        record_id,
        details
      ) VALUES (
        'sync_external_product_to_inventory',
        'items',
        'ERROR',
        NEW.id::text,
        jsonb_build_object(
          'error', SQLERRM,
          'error_detail', SQLSTATE,
          'restaurant_id', NEW.restaurant_id,
          'supplier_id', NEW.supplier_id,
          'name', NEW.name
        )
      );
    END;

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

-- Create a function to validate UUIDs
CREATE OR REPLACE FUNCTION is_valid_uuid(str TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN str ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
EXCEPTION WHEN OTHERS THEN
  RETURN FALSE;
END;
$$ LANGUAGE plpgsql;

-- Create a stored procedure for creating products with validation
CREATE OR REPLACE FUNCTION create_product(
  p_supplier_id UUID,
  p_restaurant_id UUID,
  p_name TEXT,
  p_description TEXT,
  p_unit TEXT,
  p_price NUMERIC,
  p_tva NUMERIC, -- NEW: TVA
  p_category TEXT,
  p_image TEXT,
  p_brand TEXT,
  p_minimum_order TEXT,
  p_is_external BOOLEAN
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_product_id UUID;
  v_product JSONB;
BEGIN
  -- Validate required parameters
  IF p_supplier_id IS NULL THEN
    RAISE EXCEPTION 'Supplier ID is required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM suppliers WHERE id = p_supplier_id) THEN
    RAISE EXCEPTION 'Supplier with ID % does not exist', p_supplier_id;
  END IF;

  IF p_is_external AND p_restaurant_id IS NULL THEN
    RAISE EXCEPTION 'Restaurant ID is required for external products';
  END IF;

  IF p_is_external AND NOT EXISTS (SELECT 1 FROM businesses WHERE id = p_restaurant_id) THEN
    RAISE EXCEPTION 'Business with ID % does not exist', p_restaurant_id;
  END IF;

  IF p_name IS NULL OR p_name = '' THEN
    RAISE EXCEPTION 'Product name is required';
  END IF;

  IF p_unit IS NULL OR p_unit = '' THEN
    RAISE EXCEPTION 'Unit is required';
  END IF;

  IF p_price IS NULL OR p_price <= 0 THEN
    RAISE EXCEPTION 'Price must be a positive number';
  END IF;

  -- Insert the product
  INSERT INTO items (
    supplier_id,
    restaurant_id,
    name,
    description,
    unit,
    price,
    tva, -- NEW: TVA
    category,
    image,
    brand,
    status,
    minimum_order,
    is_external
  ) VALUES (
    p_supplier_id,
    p_restaurant_id,
    p_name,
    p_description,
    p_unit,
    p_price,
    p_tva, -- NEW: TVA
    COALESCE(p_category, 'Uncategorized'),
    p_image,
    p_brand,
    'available',
    p_minimum_order,
    p_is_external
  ) RETURNING id INTO v_product_id;

  -- Log the action
  INSERT INTO trigger_logs (
    trigger_name,
    table_name,
    action,
    record_id,
    details
  ) VALUES (
    'create_product',
    'items',
    'CREATE',
    v_product_id::TEXT,
    jsonb_build_object(
      'supplier_id', p_supplier_id,
      'restaurant_id', p_restaurant_id,
      'name', p_name,
      'is_external', p_is_external
    )
  );

  -- Return the created product
  SELECT row_to_json(p)::JSONB INTO v_product
  FROM (
    SELECT * FROM items WHERE id = v_product_id
  ) p;

  RETURN v_product;
END;
$$;
