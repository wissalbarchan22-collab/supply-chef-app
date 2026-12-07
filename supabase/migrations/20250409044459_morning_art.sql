-- First, back up existing data if the table exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'inventory_transactions') THEN
    CREATE TABLE IF NOT EXISTS inventory_transactions_backup AS
    SELECT * FROM inventory_transactions;
  END IF;
END $$;

-- Drop existing inventory_transactions table if it exists
DROP TABLE IF EXISTS inventory_transactions CASCADE;

-- Create inventory_transactions table with correct schema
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

-- Add RLS to inventory_transactions
ALTER TABLE inventory_transactions ENABLE ROW LEVEL SECURITY;

-- Create policy for inventory_transactions
CREATE POLICY "Users can manage their own inventory transactions"
  ON inventory_transactions
  FOR ALL
  TO authenticated
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

-- Create indexes for performance
CREATE INDEX inventory_transactions_business_id_idx ON inventory_transactions(business_id);
CREATE INDEX inventory_transactions_item_id_idx ON inventory_transactions(item_id);
CREATE INDEX inventory_transactions_created_at_idx ON inventory_transactions(created_at);
CREATE INDEX inventory_transactions_transaction_type_idx ON inventory_transactions(transaction_type);
CREATE INDEX inventory_transactions_reference_id_idx ON inventory_transactions(reference_id);

-- Function to update inventory when order is delivered
CREATE OR REPLACE FUNCTION update_inventory_on_order_delivery()
RETURNS TRIGGER AS $$
DECLARE
  item_record RECORD;
  inventory_item_id uuid;
  current_quantity numeric;
  new_quantity numeric;
  is_external_item boolean;
BEGIN
  -- Log trigger start
  RAISE NOTICE 'update_inventory_on_order_delivery trigger fired for order ID: % with status: % -> %', NEW.id, OLD.status, NEW.status;

  -- Only proceed if status changed to 'delivered'
  IF OLD.status != 'delivered' AND NEW.status = 'delivered' THEN
    RAISE NOTICE 'Order status changed to delivered. Processing order items.';

    -- Process each order item
    FOR item_record IN
      SELECT oi.product_id, oi.quantity
      FROM order_items oi
      WHERE oi.order_id = NEW.id
    LOOP
      RAISE NOTICE 'Processing order item: product_id = %, quantity = %', item_record.product_id, item_record.quantity;

      -- Determine if the inventory item linked to this product_id is external
      -- Need to select the is_external flag first based on the product_id
      SELECT ii.id, ii.quantity, ii.is_external
      INTO inventory_item_id, current_quantity, is_external_item
      FROM inventory_items ii
      WHERE ii.item_id = item_record.product_id; -- Check if order_item product_id matches inventory_item's item_id (for external items)

      IF NOT FOUND THEN
        -- If not found by item_id, try matching by id (for internal/manual items)
        SELECT ii.id, ii.quantity, ii.is_external
        INTO inventory_item_id, current_quantity, is_external_item
        FROM inventory_items ii
        WHERE ii.id = item_record.product_id;

        IF NOT FOUND THEN
          RAISE NOTICE 'Inventory item not found for product_id: %.', item_record.product_id;
          CONTINUE; -- Skip to the next item if no inventory item is found
        ELSE
           RAISE NOTICE 'Inventory item found by ID: %, is_external: %', inventory_item_id, is_external_item;
        END IF;
      ELSE
         RAISE NOTICE 'Inventory item found by item_id: %, is_external: %', inventory_item_id, is_external_item;
      END IF;
      
      -- Check if an inventory item was found before proceeding
      IF inventory_item_id IS NOT NULL THEN
        -- Update inventory quantity
        new_quantity := current_quantity + item_record.quantity;
        
        RAISE NOTICE 'Updating inventory_item_id: % quantity from % to %', inventory_item_id, current_quantity, new_quantity;

        UPDATE inventory_items
        SET quantity = new_quantity
        WHERE id = inventory_item_id;
        
        -- Record transaction
        RAISE NOTICE 'Inserting inventory_transaction for inventory_item_id: % with quantity: %', inventory_item_id, item_record.quantity;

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
          'UPDATE',
          inventory_item_id::text,
          jsonb_build_object(
            'old_quantity', current_quantity,
            'new_quantity', new_quantity,
            'order_id', NEW.id,
            'product_id', item_record.product_id -- product_id from order_items
          )
        );
         RAISE NOTICE 'Inventory updated and transaction recorded for inventory_item_id: %', inventory_item_id;

      END IF;
    END LOOP;
  END IF;
  
   RAISE NOTICE 'update_inventory_on_order_delivery trigger finished.';
  RETURN NEW;
END;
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
      new_quantity := 0;
    END IF;
    
    UPDATE inventory_items
    SET quantity = new_quantity
    WHERE id = NEW.item_id;
    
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
      NEW.item_id,
      -NEW.quantity, -- Negative quantity for waste
      'waste',
      NEW.id,
      'waste_log',
      'Waste logging: ' || NEW.type
    );
    
    -- Log the update
    INSERT INTO trigger_logs (
      trigger_name,
      table_name,
      action,
      record_id,
      details
    ) VALUES (
      'update_inventory_on_waste_logging',
      'inventory_items',
      'UPDATE',
      NEW.item_id::text,
      jsonb_build_object(
        'old_quantity', current_quantity,
        'new_quantity', new_quantity,
        'waste_id', NEW.id,
        'waste_type', NEW.type
      )
    );
  END IF;
  
  RETURN NEW;
END;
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
  difference numeric;
BEGIN
  -- Get current inventory quantity
  SELECT quantity INTO current_quantity
  FROM inventory_items
  WHERE id = NEW.item_id;
  
  IF FOUND THEN
    -- Calculate difference
    difference := NEW.quantity - current_quantity;
    
    -- Update inventory quantity
    UPDATE inventory_items
    SET quantity = NEW.quantity
    WHERE id = NEW.item_id;
    
    -- Record transaction
    INSERT INTO inventory_transactions (
      business_id,
      item_id,
      quantity,
      transaction_type,
      reference_id,
      reference_type,
      notes,
      created_by
    ) VALUES (
      NEW.business_id,
      NEW.item_id,
      difference,
      'adjustment',
      NEW.id,
      'stock_count',
      'Stock count adjustment',
      NEW.counted_by
    );
    
    -- Log the update
    INSERT INTO trigger_logs (
      trigger_name,
      table_name,
      action,
      record_id,
      details
    ) VALUES (
      'update_inventory_on_stock_count',
      'inventory_items',
      'UPDATE',
      NEW.item_id::text,
      jsonb_build_object(
        'old_quantity', current_quantity,
        'new_quantity', NEW.quantity,
        'difference', difference,
        'stock_count_id', NEW.id
      )
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS update_inventory_on_stock_count ON stock_counts;

-- Create trigger for stock count
CREATE TRIGGER update_inventory_on_stock_count
AFTER INSERT ON stock_counts
FOR EACH ROW
EXECUTE FUNCTION update_inventory_on_stock_count();

-- Add metadata to stock_counts if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'stock_counts' AND column_name = 'metadata'
  ) THEN
    ALTER TABLE stock_counts ADD COLUMN metadata jsonb;
  END IF;
END $$;

-- Add storage_area_id to inventory_items if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'inventory_items' AND column_name = 'storage_area_id'
  ) THEN
    ALTER TABLE inventory_items ADD COLUMN storage_area_id uuid REFERENCES storage_areas(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Add barcode to inventory_items if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'inventory_items' AND column_name = 'barcode'
  ) THEN
    ALTER TABLE inventory_items ADD COLUMN barcode varchar(50);
    -- Create a partial unique index that only applies when barcode is not null
    CREATE UNIQUE INDEX inventory_items_barcode_unique_idx ON inventory_items (barcode)
    WHERE barcode IS NOT NULL;
  END IF;
END $$;

-- Restore data from backup if it exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'inventory_transactions_backup') THEN
    INSERT INTO inventory_transactions (
      id,
      business_id,
      item_id,
      quantity,
      transaction_type,
      reference_id,
      reference_type,
      notes,
      created_at,
      created_by
    )
    SELECT
      id,
      business_id,
      item_id,
      quantity,
      transaction_type,
      reference_id,
      reference_type,
      notes,
      created_at,
      created_by
    FROM
      inventory_transactions_backup
    ON CONFLICT (id) DO NOTHING;
    
    -- Drop the backup table
    DROP TABLE inventory_transactions_backup;
  END IF;
END $$;
