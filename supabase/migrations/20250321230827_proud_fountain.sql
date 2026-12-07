/*
  # Add image column to inventory_items table

  1. Changes
    - Add `image` column to `inventory_items` table to store product image URLs

  2. Notes
    - Column is nullable since not all products will have images
    - Uses text type to store image URLs
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'inventory_items' AND column_name = 'image'
  ) THEN
    ALTER TABLE inventory_items ADD COLUMN image text;
  END IF;
END $$;
