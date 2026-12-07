-- Create items table
CREATE TABLE IF NOT EXISTS items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  unit text NOT NULL,
  price numeric NOT NULL,
  category text,
  image text,
  brand text,
  status text DEFAULT 'available',
  minimum_order text,
  is_external boolean DEFAULT false,
  restaurant_id uuid REFERENCES businesses(id) ON DELETE CASCADE,
  supplier_id uuid REFERENCES suppliers(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Add item_id to inventory_items if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'inventory_items' AND column_name = 'item_id'
  ) THEN
    ALTER TABLE inventory_items 
    ADD COLUMN item_id uuid REFERENCES items(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Enable RLS on items table
ALTER TABLE items ENABLE ROW LEVEL SECURITY;

-- Create policies for items table

-- 1. Users can view internal products (is_external = false)
CREATE POLICY "Users can view internal products"
  ON items
  FOR SELECT
  TO authenticated
  USING (is_external = false);

-- 2. Users can view and manage their own external products
CREATE POLICY "Users can manage their own external products"
  ON items
  FOR ALL
  TO authenticated
  USING (
    is_external = true AND restaurant_id IN (
      SELECT id FROM businesses WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    is_external = true AND restaurant_id IN (
      SELECT id FROM businesses WHERE user_id = auth.uid()
    )
  );

-- 3. Suppliers can manage their own products
CREATE POLICY "Suppliers can manage their own products"
  ON items
  FOR ALL
  TO authenticated
  USING (
    supplier_id IN (
      SELECT id FROM suppliers WHERE business_id IN (
        SELECT id FROM businesses WHERE user_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    supplier_id IN (
      SELECT id FROM suppliers WHERE business_id IN (
        SELECT id FROM businesses WHERE user_id = auth.uid()
      )
    )
  );

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_items_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for updating updated_at on items
CREATE TRIGGER update_items_updated_at
  BEFORE UPDATE ON items
  FOR EACH ROW
  EXECUTE FUNCTION update_items_updated_at();

-- Create function to sync inventory_items when external products are created
CREATE OR REPLACE FUNCTION sync_external_product_to_inventory()
RETURNS TRIGGER AS $$
BEGIN
  -- Only sync external products
  IF NEW.is_external = true AND NEW.restaurant_id IS NOT NULL THEN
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
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to sync external products after insert
CREATE TRIGGER sync_external_product_after_insert
  AFTER INSERT ON items
  FOR EACH ROW
  EXECUTE FUNCTION sync_external_product_to_inventory();

-- Create function to update inventory when orders with external products are delivered
CREATE OR REPLACE FUNCTION update_inventory_on_order_delivery()
RETURNS TRIGGER AS $$
DECLARE
  v_storage_area_id uuid;
  v_business_id uuid;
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
    
    -- Create stock count records for delivered items
    INSERT INTO stock_counts (
      business_id,
      item_id,
      storage_area_id,
      quantity,
      counted_at,
      counted_by -- Added this column
    )
    SELECT 
      v_business_id,
      ii.id,
      v_storage_area_id,
      oi.quantity,
      NOW(),
      NEW.user_id -- Added NEW.user_id to match counted_by
    FROM order_items oi
    JOIN inventory_items ii ON oi.product_id = ii.id
    WHERE oi.order_id = NEW.id;
    
    -- Update inventory quantities
    UPDATE inventory_items ii
    SET quantity = ii.quantity + oi.quantity
    FROM order_items oi
    WHERE oi.order_id = NEW.id
    AND oi.product_id = ii.id;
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

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS items_supplier_id_idx ON items(supplier_id);
CREATE INDEX IF NOT EXISTS items_restaurant_id_idx ON items(restaurant_id);
CREATE INDEX IF NOT EXISTS items_is_external_idx ON items(is_external);
CREATE INDEX IF NOT EXISTS items_category_idx ON items(category);
CREATE INDEX IF NOT EXISTS items_status_idx ON items(status);
CREATE INDEX IF NOT EXISTS inventory_items_item_id_idx ON inventory_items(item_id);
