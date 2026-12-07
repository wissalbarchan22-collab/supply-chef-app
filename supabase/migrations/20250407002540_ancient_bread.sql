-- Add external_uuid column to suppliers if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'suppliers' AND column_name = 'external_uuid'
  ) THEN
    ALTER TABLE suppliers ADD COLUMN external_uuid uuid DEFAULT gen_random_uuid();
  END IF;
END $$;

-- Create function to ensure external_uuid is set for new suppliers
CREATE OR REPLACE FUNCTION ensure_supplier_external_uuid()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.external_uuid IS NULL THEN
    NEW.external_uuid := gen_random_uuid();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for suppliers only if it doesn't already exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgname = 'ensure_supplier_external_uuid_trigger'
  ) THEN
    CREATE TRIGGER ensure_supplier_external_uuid_trigger
    BEFORE INSERT ON suppliers
    FOR EACH ROW
    EXECUTE FUNCTION ensure_supplier_external_uuid();
  END IF;
END $$;

-- Update existing suppliers with UUIDs if they don't have one
UPDATE suppliers
SET external_uuid = gen_random_uuid()
WHERE external_uuid IS NULL;

-- Make external_uuid NOT NULL after ensuring all existing records have a value
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'suppliers'
    AND column_name = 'external_uuid'
    AND is_nullable = 'YES'
  ) THEN
    ALTER TABLE suppliers ALTER COLUMN external_uuid SET NOT NULL;
  END IF;
END $$;

-- Create index for efficient querying if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE indexname = 'suppliers_external_uuid_idx'
  ) THEN
    CREATE INDEX suppliers_external_uuid_idx ON suppliers(external_uuid);
  END IF;
END $$;

-- Add external_supplier_uuid column to items table if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'external_supplier_uuid'
  ) THEN
    ALTER TABLE items ADD COLUMN external_supplier_uuid uuid;
    -- Create index for efficient querying
    CREATE INDEX items_external_supplier_uuid_idx ON items(external_supplier_uuid);
  END IF;
END $$;

-- Drop the existing trigger if it exists
DROP TRIGGER IF EXISTS sync_external_product_after_insert ON items;

-- Create or replace the function for syncing external products
CREATE OR REPLACE FUNCTION sync_external_product_to_inventory()
RETURNS TRIGGER AS $$
DECLARE
  v_supplier_uuid uuid;
BEGIN
  -- Only sync external products
  IF NEW.is_external = true AND NEW.restaurant_id IS NOT NULL THEN
    -- Get the supplier's external UUID
    SELECT external_uuid INTO v_supplier_uuid
    FROM suppliers
    WHERE id = NEW.supplier_id;
    
    -- Update the item with the supplier's external UUID
    UPDATE items
    SET external_supplier_uuid = v_supplier_uuid
    WHERE id = NEW.id;
    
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
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create the trigger
CREATE TRIGGER sync_external_product_after_insert
AFTER INSERT ON items
FOR EACH ROW
EXECUTE FUNCTION sync_external_product_to_inventory();
