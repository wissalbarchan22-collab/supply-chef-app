/*  1. Changes
    - Add `product_id` column for external product identification
    - Add `par_level` column for inventory management
    - Add `brand` column for product branding
    - Add `status` column for product availability status
    - Add `minimum_order` column for minimum order requirements

  2. Notes
    - All new columns are nullable to maintain compatibility with existing data
    - These fields match what's shown in the AddProduct.tsx and ItemDetails.tsx components
*/

-- Add product_id column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'inventory_items' AND column_name = 'product_id'
  ) THEN
    ALTER TABLE inventory_items ADD COLUMN product_id text;
  END IF;
END $$;

-- Add par_level column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'inventory_items' AND column_name = 'par_level'
  ) THEN
    ALTER TABLE inventory_items ADD COLUMN par_level numeric;
  END IF;
END $$;

-- Add brand column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'inventory_items' AND column_name = 'brand'
  ) THEN
    ALTER TABLE inventory_items ADD COLUMN brand text;
  END IF;
END $$;

-- Add status column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'inventory_items' AND column_name = 'status'
  ) THEN
    ALTER TABLE inventory_items ADD COLUMN status text DEFAULT 'available';
  END IF;
END $$;

-- Add minimum_order column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'inventory_items' AND column_name = 'minimum_order'
  ) THEN
    ALTER TABLE inventory_items ADD COLUMN minimum_order text;
  END IF;
END $$;

-- Add is_favorite column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'inventory_items' AND column_name = 'is_favorite'
  ) THEN
    ALTER TABLE inventory_items ADD COLUMN is_favorite boolean DEFAULT false;
  END IF;
END $$;

