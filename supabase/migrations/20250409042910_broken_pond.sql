-- Add storage_area_id to inventory_items if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM   information_schema.columns 
    WHERE  table_name = 'inventory_items'
    AND    column_name = 'storage_area_id'
  ) THEN
    ALTER TABLE inventory_items 
    ADD COLUMN storage_area_id uuid 
    REFERENCES storage_areas(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Add barcode to inventory_items if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM   information_schema.columns 
    WHERE  table_name = 'inventory_items'
    AND    column_name = 'barcode'
  ) THEN
    ALTER TABLE inventory_items 
    ADD COLUMN barcode varchar(50);
  END IF;
END $$;

-- Create unique index for barcode if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE tablename = 'inventory_items' 
    AND indexname = 'inventory_items_barcode_unique_idx'
  ) THEN
    CREATE UNIQUE INDEX inventory_items_barcode_unique_idx 
    ON inventory_items (barcode) 
    WHERE barcode IS NOT NULL;
  END IF;
END $$;

-- Create inventory_transactions table if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM   information_schema.tables 
    WHERE  table_name = 'inventory_transactions'
  ) THEN
    CREATE TABLE inventory_transactions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      item_id uuid NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
      quantity numeric NOT NULL,
      transaction_type text NOT NULL CHECK (transaction_type IN ('purchase', 'sale', 'adjustment', 'waste', 'transfer')),
      reference_id uuid,
      reference_type text,
      notes text,
      created_at timestamptz DEFAULT now(),
      created_by uuid REFERENCES team_members(id) ON DELETE SET NULL
    );
  END IF;
END $$;

-- Enable Row Level Security (RLS) on inventory_transactions
ALTER TABLE inventory_transactions ENABLE ROW LEVEL SECURITY;

-- Create policy for inventory_transactions if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Users can manage their own inventory transactions' AND tablename = 'inventory_transactions') THEN
    CREATE POLICY "Users can manage their own inventory transactions" 
    ON inventory_transactions
    FOR ALL 
    TO authenticated
    USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
    WITH CHECK (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));
  END IF;
END $$;

-- Add metadata to stock_counts if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'stock_counts' 
    AND column_name = 'metadata'
  ) THEN
    ALTER TABLE stock_counts ADD COLUMN metadata jsonb;
  END IF;
END $$;

-- Create indexes for performance if they don't exist
CREATE INDEX IF NOT EXISTS inventory_transactions_business_id_idx 
ON inventory_transactions(business_id);

CREATE INDEX IF NOT EXISTS inventory_transactions_item_id_idx 
ON inventory_transactions(item_id);

CREATE INDEX IF NOT EXISTS inventory_transactions_created_at_idx 
ON inventory_transactions(created_at);

CREATE INDEX IF NOT EXISTS inventory_transactions_transaction_type_idx 
ON inventory_transactions(transaction_type);

CREATE INDEX IF NOT EXISTS inventory_transactions_reference_id_idx 
ON inventory_transactions(reference_id);

-- Function to update inventory when order is delivered
CREATE OR REPLACE FUNCTION update_inventory_on_order_delivery()
RETURNS TRIGGER AS $$
DECLARE
  item_record RECORD;
  inventory_item_id uuid;
  current_quantity numeric;
  -- Add a variable to check if the inventory item was found
  inventory_item_found boolean;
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
      'message', 'Trigger fired for order update'\
    )\
  );\

  -- Only proceed if status changed to 'delivered'
  IF OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'delivered' THEN -- Added IS DISTINCT FROM for clarity/safety
    -- Log status transition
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
        'message', 'Order status transitioned to delivered'\
      )\
    );\

    -- Process each order item
    FOR item_record IN 
      SELECT oi.product_id, oi.quantity 
      FROM order_items oi 
      WHERE oi.order_id = NEW.id
    LOOP
      -- Get current inventory quantity
      SELECT id, quantity INTO inventory_item_id, current_quantity
      FROM inventory_items
      WHERE item_id = item_record.product_id
      AND business_id = NEW.business_id; -- Added business_id to WHERE clause for accuracy

      -- Check if inventory item was found
      GET DIAGNOSTICS inventory_item_found = FOUND;

      IF inventory_item_found THEN
        -- Update inventory quantity
        new_quantity := current_quantity + item_record.quantity;

        UPDATE inventory_items
        SET quantity = new_quantity
        WHERE id = inventory_item_id;

        -- Record transaction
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
          inventory_item_id,
          item_record.quantity,
          'purchase',
          NEW.id,
          'order',
          'Order delivery from ' || (SELECT name FROM suppliers WHERE id = NEW.supplier_id)
        );

        -- Log the update
        INSERT INTO trigger_logs (
          trigger_name,
          table_name,
          action,
          record_id,
          details
        ) VALUES (
          'update_inventory_on_order_delivery',
          'inventory_items',
          'QUANTITY_UPDATED', -- More specific action
          inventory_item_id::text,
          jsonb_build_object(
            'order_id', NEW.id,
            'product_id', item_record.product_id,
            'quantity_added', item_record.quantity,
            'old_quantity', current_quantity,
            'new_quantity', new_quantity\
          )\
        );\
      ELSE\
        -- Log that no matching inventory item was found\
        INSERT INTO trigger_logs (\
          trigger_name,\
          table_name,\
          action,\
          record_id,\
          details\
        ) VALUES (\
          'update_inventory_on_order_delivery',\
          'inventory_items',\
          'NO_MATCH',\
          NEW.id::text, -- Log with order_id as record_id\
          jsonb_build_object(\
            'order_id', NEW.id,\
            'product_id', item_record.product_id,\
            'message', 'No matching inventory_item found for order_item product_id'\
          )\
        );\
      END IF;\
    END LOOP;\
  END IF;\

  RETURN NEW;\
END;\
$$ LANGUAGE plpgsql;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS update_inventory_on_order_delivery ON orders;

-- Create trigger for order delivery
CREATE TRIGGER update_inventory_on_order_delivery
AFTER UPDATE ON orders
FOR EACH ROW
EXECUTE FUNCTION update_inventory_on_order_delivery();

-- Function to update inventory on waste logging
CREATE OR REPLACE FUNCTION update_inventory_on_waste_logging()
RETURNS TRIGGER AS $$
DECLARE
  current_quantity numeric;
  new_quantity numeric;
BEGIN
  -- Get current inventory quantity
  SELECT quantity INTO current_quantity
  FROM inventory_items
  WHERE id = NEW.item_id;
  
  IF FOUND THEN
    -- Update inventory quantity
    new_quantity := current_quantity - NEW.quantity;
    
    -- Ensure quantity doesn't go below zero
    IF new_quantity < 0 THEN
      new_quantity = 0;
    END IF;
    
    UPDATE inventory_items
    SET quantity = new_quantity
    WHERE id = NEW.item_id;
    
    -- Record transaction for waste logging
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
      NEW.item_id,
      NEW.quantity,
      'waste',
      NEW.id,
      'waste_log',
      'Waste logged for product ' || (SELECT name FROM inventory_items WHERE id = NEW.item_id)\
    );\
  END IF;\
  
  RETURN NEW;\
END;\
$$ LANGUAGE plpgsql;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS update_inventory_on_waste_logging ON waste_logs;

-- Create trigger for waste logging
CREATE TRIGGER update_inventory_on_waste_logging
AFTER INSERT ON waste_logs
FOR EACH ROW
EXECUTE FUNCTION update_inventory_on_waste_logging();

-- Function to update inventory on stock count
CREATE OR REPLACE FUNCTION update_inventory_on_stock_count()
RETURNS TRIGGER AS $$
DECLARE
  current_quantity numeric;
  new_quantity numeric;
BEGIN
  -- Get current inventory quantity
  SELECT quantity INTO current_quantity
  FROM inventory_items
  WHERE id = NEW.item_id;
  
  -- Update inventory quantity based on count
  new_quantity := NEW.count_quantity;
  
  UPDATE inventory_items
  SET quantity = new_quantity
  WHERE id = NEW.item_id;
  
  -- Record transaction for stock count update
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
    NEW.item_id,
    NEW.count_quantity - current_quantity,\
    'adjustment',
    NEW.id,
    'stock_count',
    'Stock count updated for product ' || (SELECT name FROM inventory_items WHERE id = NEW.item_id)\
  );\
  
  RETURN NEW;\
END;\
$$ LANGUAGE plpgsql;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS update_inventory_on_stock_count ON stock_counts;

-- Create trigger for stock count update
CREATE TRIGGER update_inventory_on_stock_count
AFTER INSERT ON stock_counts
FOR EACH ROW
EXECUTE FUNCTION update_inventory_on_stock_count();
