-- Add threshold column if it doesn't exist
DO $$ 
BEGIN 
  IF NOT EXISTS ( 
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'inventory_items' AND column_name = 'threshold' 
  ) THEN 
    ALTER TABLE inventory_items ADD COLUMN threshold numeric DEFAULT 5 NOT NULL; 
  ELSE 
    -- If column exists but allows NULL values, make it NOT NULL with a default
    ALTER TABLE inventory_items 
    ALTER COLUMN threshold SET DEFAULT 5, 
    ALTER COLUMN threshold SET NOT NULL; 
  END IF; 
END $$;

-- Update any existing records that might have NULL threshold values
UPDATE inventory_items
SET threshold = 5
WHERE threshold IS NULL;

-- Add a check constraint to ensure threshold is non-negative
DO $$ 
BEGIN 
  IF NOT EXISTS ( 
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'inventory_items_threshold_check' 
  ) THEN 
    ALTER TABLE inventory_items 
    ADD CONSTRAINT inventory_items_threshold_check 
    CHECK (threshold >= 0); 
  END IF; 
END $$;

-- Log the migration
INSERT INTO trigger_logs ( 
  trigger_name, 
  table_name, 
  action, 
  record_id, 
  details 
) VALUES ( 
  'migration', 
  'inventory_items', 
  'ADD_COLUMN', 
  'threshold', 
  jsonb_build_object( 
    'description', 'Added threshold column to inventory_items table', 
    'default_value', 5, 
    'constraint', 'non-negative' 
  ) 
);
