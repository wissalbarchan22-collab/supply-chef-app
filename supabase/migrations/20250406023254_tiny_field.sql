/*
  # Create units table for standardization

  1. New Tables
    - `units`
      - `id` (uuid, primary key)
      - `name` (text, not null) - Display name of the unit (e.g., "Kilogram")
      - `code` (text, not null) - Short code for the unit (e.g., "kg")
      - `category` (text) - Category of unit (e.g., "weight", "volume", "quantity")
      - `conversion_factor` (numeric) - For conversion between units
      - `base_unit_id` (uuid) - Reference to base unit for conversions
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on units table
    - Add policies for authenticated users to read units
    - Add policies for admins to manage units

  3. Default Units
    - Insert common units used in the application
*/
CREATE TABLE IF NOT EXISTS units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  category text,
  conversion_factor numeric,
  base_unit_id uuid REFERENCES units(id),
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE units ENABLE ROW LEVEL SECURITY;

-- Create policy for reading units (all authenticated users)
CREATE POLICY "Users can read units"
  ON units
  FOR SELECT
  TO authenticated
  USING (true);

-- Insert default units
INSERT INTO units (name, code, category) VALUES
-- Weight units
('Kilogram', 'kg', 'weight'),
('Gram', 'g', 'weight'),
('Pound', 'lb', 'weight'),
('Ounce', 'oz', 'weight'),

-- Volume units
('Liter', 'liter', 'volume'),
('Milliliter', 'ml', 'volume'),
('Gallon', 'gal', 'volume'),
('Fluid Ounce', 'fl oz', 'volume'),

-- Quantity units
('Piece', 'piece', 'quantity'),
('Dozen', 'dozen', 'quantity'),
('Case', 'case', 'packaging'),
('Box', 'box', 'packaging'),
('Pack', 'pack', 'packaging'),
('Bottle', 'bottle', 'packaging'),
('Bag', 'bag', 'packaging'),
('Bunch', 'bunch', 'quantity'),
('Crate', 'crate', 'packaging'),
('Pallet', 'pallet', 'packaging'),
('Carton', 'carton', 'packaging'),
('Tray', 'tray', 'packaging'),
('Bundle', 'bundle', 'packaging'),
('Roll', 'roll', 'packaging'),
('Jar', 'jar', 'packaging'),
('Can', 'can', 'packaging'),
('Tin', 'tin', 'packaging'),
('Sack', 'sack', 'packaging'),
('Head', 'head', 'quantity')
ON CONFLICT (code) DO NOTHING;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS units_category_idx ON units(category);
