/*
  # Add order status keywords and webhook handling

  1. New Tables
    - `order_status_keywords`
      - `id` (uuid, primary key)
      - `business_id` (uuid, foreign key to businesses)
      - `keyword` (text) - The keyword to trigger status change
      - `status` (text) - The status to change to
      - `language` (text) - Language of the keyword
      - `created_at` (timestamptz)

  2. Changes to existing tables
    - Add `webhook_enabled` to suppliers table
    - Add `webhook_url` to suppliers table
    - Add `webhook_secret` to suppliers table

  3. Security
    - Enable RLS on new table
    - Add policies for authenticated users to manage their own data
*/
-- Create order_status_keywords table
CREATE TABLE IF NOT EXISTS order_status_keywords (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
  keyword text NOT NULL,
  status text NOT NULL,
  language text DEFAULT 'en',
  created_at timestamptz DEFAULT now()
);

-- Add webhook fields to suppliers table if they don't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'suppliers' AND column_name = 'webhook_enabled'
  ) THEN
    ALTER TABLE suppliers ADD COLUMN webhook_enabled boolean DEFAULT false;
  END IF;
END $$;

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'suppliers' AND column_name = 'webhook_url'
  ) THEN
    ALTER TABLE suppliers ADD COLUMN webhook_url text;
  END IF;
END $$;

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'suppliers' AND column_name = 'webhook_secret'
  ) THEN
    ALTER TABLE suppliers ADD COLUMN webhook_secret text;
  END IF;
END $$;

-- Enable RLS on new table
ALTER TABLE order_status_keywords ENABLE ROW LEVEL SECURITY;

-- Create policies for order_status_keywords
CREATE POLICY "Users can manage their order status keywords"
  ON order_status_keywords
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

-- Create function to update order status based on keywords
CREATE OR REPLACE FUNCTION update_order_status_from_message()
RETURNS TRIGGER AS $$
DECLARE
  v_business_id uuid;
  v_supplier_id uuid;
  v_keyword text;
  v_status text;
  v_order_id uuid;
BEGIN
  -- Only process inbound messages
  IF NEW.direction != 'inbound' THEN
    RETURN NEW;
  END IF;
  
  -- Get conversation details
  SELECT business_id, supplier_id INTO v_business_id, v_supplier_id
  FROM conversations
  WHERE id = NEW.conversation_id;
  
  -- Check if message contains any status keywords
  SELECT keyword, status INTO v_keyword, v_status
  FROM order_status_keywords
  WHERE business_id = v_business_id
    AND NEW.content ILIKE '%' || keyword || '%'
  LIMIT 1;
  
  -- If a keyword was found, update the most recent order
  IF v_keyword IS NOT NULL AND v_status IS NOT NULL THEN
    -- Find the most recent order for this supplier
    SELECT id INTO v_order_id
    FROM orders
    WHERE business_id = v_business_id
      AND supplier_id = v_supplier_id
      AND status != 'delivered' -- Don't update already delivered orders
    ORDER BY created_at DESC
    LIMIT 1;
    
    -- Update the order status
    IF v_order_id IS NOT NULL THEN
      UPDATE orders
      SET status = v_status
      WHERE id = v_order_id;
      
      -- Create a notification about the status change
      INSERT INTO notifications (
        business_id,
        user_id,
        title,
        message,
        type,
        read
      )
      SELECT
        v_business_id,
        user_id,
        'Order Status Updated',
        'Order #' || v_order_id || ' status changed to ' || v_status,
        'order_update',
        false
      FROM businesses
      WHERE id = v_business_id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for external_message_logs
CREATE TRIGGER update_order_status_after_message_insert
  AFTER INSERT ON external_message_logs
  FOR EACH ROW
  EXECUTE FUNCTION update_order_status_from_message();

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS order_status_keywords_business_id_idx ON order_status_keywords(business_id);
CREATE INDEX IF NOT EXISTS order_status_keywords_keyword_idx ON order_status_keywords(keyword);
