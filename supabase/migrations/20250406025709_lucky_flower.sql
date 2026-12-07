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
-- First check if the policy already exists to avoid the error
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'units' AND policyname = 'Users can read units'
  ) THEN
    CREATE POLICY "Users can read units"
      ON units
      FOR SELECT
      TO authenticated
      USING (true);
  END IF;
END
$$;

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
