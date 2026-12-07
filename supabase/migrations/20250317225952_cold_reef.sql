/*
  # Create suppliers table and relationships

  1. New Tables
    - `suppliers`
      - `id` (uuid, primary key)
      - `name` (text, not null)
      - `logo` (text)
      - `description` (text)
      - `city` (text)
      - `cutoff_time` (text)
      - `category` (text)
      - `business_id` (uuid, foreign key to businesses)
      - `is_internal` (boolean)
      - `created_at` (timestamptz)
      - `contact_email` (text)
      - `contact_phone` (text)
      - `preferred_contact` (text)
      - `status` (text)

  2. Security
    - Enable RLS on suppliers table
    - Add policies for authenticated users to manage their own suppliers
*/
CREATE TABLE IF NOT EXISTS suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  logo text,
  description text,
  city text,
  cutoff_time text,
  category text NOT NULL,
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE,
  is_internal boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  contact_email text,
  contact_phone text,
  preferred_contact text,
  status text DEFAULT 'active'
);

ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;

-- Policy to allow businesses to manage their own suppliers
CREATE POLICY "Users can manage their own suppliers"
  ON suppliers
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

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS suppliers_business_id_idx ON suppliers(business_id);
CREATE INDEX IF NOT EXISTS suppliers_category_idx ON suppliers(category);
CREATE INDEX IF NOT EXISTS suppliers_status_idx ON suppliers(status);
