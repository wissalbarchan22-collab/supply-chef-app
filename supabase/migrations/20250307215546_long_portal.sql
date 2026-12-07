/*
  # Create inventory tracking tables

  1. New Tables
    - `inventory_items`
      - `id` (uuid, primary key)
      - `business_id` (uuid, foreign key to businesses)
      - `name` (text)
      - `quantity` (numeric)
      - `unit` (text)
      - `threshold` (numeric)
      - `end_date` (timestamptz)
      - `value` (numeric)
      - `category` (text)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

    - `waste_logs`
      - `id` (uuid, primary key)
      - `business_id` (uuid, foreign key to businesses)
      - `item_id` (uuid, foreign key to inventory_items)
      - `quantity` (numeric)
      - `value` (numeric)
      - `type` (text) - 'expired' or 'spoilage'
      - `date` (timestamptz)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on both tables
    - Add policies for authenticated users to manage their own data
*/
-- Create inventory_items table
CREATE TABLE IF NOT EXISTS inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  quantity numeric NOT NULL DEFAULT 0,
  unit text NOT NULL,
  threshold numeric NOT NULL,
  end_date timestamptz,
  value numeric NOT NULL DEFAULT 0,
  category text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create waste_logs table
CREATE TABLE IF NOT EXISTS waste_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
  item_id uuid REFERENCES inventory_items(id) ON DELETE CASCADE NOT NULL,
  quantity numeric NOT NULL,
  value numeric NOT NULL,
  type text NOT NULL CHECK (type IN ('expired', 'spoilage')),
  date timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE waste_logs ENABLE ROW LEVEL SECURITY;

-- Create policies for inventory_items
CREATE POLICY "Users can manage their own inventory"
  ON inventory_items
  FOR ALL
  TO authenticated
  USING (
    business_id IN (
      SELECT id FROM businesses WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    business_id IN (
      SELECT id FROM businesses WHERE user_id = auth.uid()
    )
  );

-- Create policies for waste_logs
CREATE POLICY "Users can manage their own waste logs"
  ON waste_logs
  FOR ALL
  TO authenticated
  USING (
    business_id IN (
      SELECT id FROM businesses WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    business_id IN (
      SELECT id FROM businesses WHERE user_id = auth.uid()
    )
  );

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE 'plpgsql';

-- Create trigger for inventory_items
CREATE TRIGGER update_inventory_items_updated_at
  BEFORE UPDATE ON inventory_items
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS inventory_items_business_id_idx ON inventory_items(business_id);
CREATE INDEX IF NOT EXISTS inventory_items_category_idx ON inventory_items(category);
CREATE INDEX IF NOT EXISTS waste_logs_business_id_idx ON waste_logs(business_id);
CREATE INDEX IF NOT EXISTS waste_logs_item_id_idx ON waste_logs(item_id);
CREATE INDEX IF NOT EXISTS waste_logs_date_idx ON waste_logs(date);
