/*
  # Add missing tables for complete app functionality

  1. New Tables
    - `storage_areas`
      - `id` (uuid, primary key)
      - `business_id` (uuid, foreign key to businesses)
      - `name` (text)
      - `description` (text)
      - `created_at` (timestamptz)

    - `stock_counts`
      - `id` (uuid, primary key)
      - `business_id` (uuid, foreign key to businesses)
      - `item_id` (uuid, foreign key to inventory_items)
      - `storage_area_id` (uuid, foreign key to storage_areas)
      - `quantity` (numeric)
      - `counted_by` (uuid, foreign key to team_members)
      - `counted_at` (timestamptz)
      - `created_at` (timestamptz)

    - `orders`
      - `id` (uuid, primary key)
      - `business_id` (uuid, foreign key to businesses)
      - `supplier_id` (uuid, foreign key to suppliers)
      - `status` (text)
      - `delivery_date` (timestamptz)
      - `delivery_time` (text)
      - `subtotal` (numeric)
      - `vat` (numeric)
      - `total` (numeric)
      - `note` (text)
      - `created_at` (timestamptz)

    - `order_items`
      - `id` (uuid, primary key)
      - `order_id` (uuid, foreign key to orders)
      - `product_id` (uuid, foreign key to inventory_items)
      - `quantity` (numeric)
      - `unit_price` (numeric)
      - `total_price` (numeric)
      - `created_at` (timestamptz)

    - `notifications`
      - `id` (uuid, primary key)
      - `business_id` (uuid, foreign key to businesses)
      - `user_id` (uuid, foreign key to auth.users)
      - `title` (text)
      - `message` (text)
      - `type` (text)
      - `read` (boolean)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated users to manage their own data
*/

-- Create storage_areas table
CREATE TABLE IF NOT EXISTS storage_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  description text,
  created_at timestamptz DEFAULT now()
);

-- Create stock_counts table
CREATE TABLE IF NOT EXISTS stock_counts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
  item_id uuid REFERENCES inventory_items(id) ON DELETE CASCADE NOT NULL,
  storage_area_id uuid REFERENCES storage_areas(id) ON DELETE CASCADE NOT NULL,
  quantity numeric NOT NULL,
  counted_by uuid REFERENCES team_members(id) ON DELETE SET NULL,
  counted_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
  supplier_id uuid REFERENCES suppliers(id) ON DELETE CASCADE NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  delivery_date timestamptz NOT NULL,
  delivery_time text NOT NULL,
  subtotal numeric NOT NULL DEFAULT 0,
  vat numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  note text,
  created_at timestamptz DEFAULT now()
);

-- Create order_items table
CREATE TABLE IF NOT EXISTS order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES orders(id) ON DELETE CASCADE NOT NULL,
  product_id uuid REFERENCES inventory_items(id) ON DELETE CASCADE NOT NULL,
  quantity numeric NOT NULL,
  unit_price numeric NOT NULL,
  total_price numeric NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Create notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  type text NOT NULL,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE storage_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Policies
-- storage_areas
CREATE POLICY "Users can manage their storage areas"
  ON storage_areas FOR ALL TO authenticated
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

-- stock_counts
CREATE POLICY "Users can manage their stock counts"
  ON stock_counts FOR ALL TO authenticated
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

-- orders
CREATE POLICY "Users can manage their orders"
  ON orders FOR ALL TO authenticated
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

-- order_items
CREATE POLICY "Users can manage their order items"
  ON order_items FOR ALL TO authenticated
  USING (
    order_id IN (
      SELECT id FROM orders WHERE business_id IN (
        SELECT id FROM businesses WHERE user_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    order_id IN (
      SELECT id FROM orders WHERE business_id IN (
        SELECT id FROM businesses WHERE user_id = auth.uid()
      )
    )
  );

-- notifications
CREATE POLICY "Users can manage their notifications"
  ON notifications FOR ALL TO authenticated
  USING (
    business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()) OR
    user_id = auth.uid()
  )
  WITH CHECK (
    business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()) OR
    user_id = auth.uid()
  );

-- Indexes
CREATE INDEX IF NOT EXISTS storage_areas_business_id_idx ON storage_areas(business_id);

CREATE INDEX IF NOT EXISTS stock_counts_business_id_idx ON stock_counts(business_id);
CREATE INDEX IF NOT EXISTS stock_counts_item_id_idx ON stock_counts(item_id);
CREATE INDEX IF NOT EXISTS stock_counts_storage_area_id_idx ON stock_counts(storage_area_id);

CREATE INDEX IF NOT EXISTS orders_business_id_idx ON orders(business_id);
CREATE INDEX IF NOT EXISTS orders_supplier_id_idx ON orders(supplier_id);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders(status);

CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON order_items(order_id);
CREATE INDEX IF NOT EXISTS order_items_product_id_idx ON order_items(product_id);

CREATE INDEX IF NOT EXISTS notifications_business_id_idx ON notifications(business_id);
CREATE INDEX IF NOT EXISTS notifications_user_id_idx ON notifications(user_id);
CREATE INDEX IF NOT EXISTS notifications_read_idx ON notifications(read);
