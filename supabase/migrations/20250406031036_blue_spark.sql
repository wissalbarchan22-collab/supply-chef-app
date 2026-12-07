/*
  # Create additional reference tables

  1. New Tables
    - `unit_conversions` - For storing conversion factors between different units
    - `message_templates` - For storing reusable message templates

  2. Security
    - Enable RLS on all tables
    - Add appropriate policies
*/

-- Create unit_conversions table for converting between different units
CREATE TABLE IF NOT EXISTS unit_conversions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_unit_id uuid REFERENCES units(id) ON DELETE CASCADE NOT NULL,
  to_unit_id uuid REFERENCES units(id) ON DELETE CASCADE NOT NULL,
  conversion_factor numeric NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(from_unit_id, to_unit_id)
);

-- Enable RLS on unit_conversions
ALTER TABLE unit_conversions ENABLE ROW LEVEL SECURITY;

-- Create policy for reading unit_conversions (all authenticated users)
CREATE POLICY "Users can read unit conversions"
  ON unit_conversions
  FOR SELECT
  TO authenticated
  USING (true);

-- Create message_templates table for storing reusable message templates
CREATE TABLE IF NOT EXISTS message_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  template text NOT NULL,
  type text NOT NULL, -- 'order', 'confirmation', 'general', etc.
  language text DEFAULT 'en',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS on message_templates
ALTER TABLE message_templates ENABLE ROW LEVEL SECURITY;

-- Create policy for message_templates
CREATE POLICY "Users can manage their message templates"
  ON message_templates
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
CREATE OR REPLACE FUNCTION update_message_templates_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for message_templates
CREATE TRIGGER update_message_templates_updated_at
  BEFORE UPDATE ON message_templates
  FOR EACH ROW
  EXECUTE FUNCTION update_message_templates_updated_at();

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS unit_conversions_from_unit_id_idx ON unit_conversions(from_unit_id);
CREATE INDEX IF NOT EXISTS unit_conversions_to_unit_id_idx ON unit_conversions(to_unit_id);
CREATE INDEX IF NOT EXISTS message_templates_business_id_idx ON message_templates(business_id);
CREATE INDEX IF NOT EXISTS message_templates_type_idx ON message_templates(type);

-- Insert some common unit conversions
INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
SELECT u1.id, u2.id, 1000
FROM units u1, units u2
WHERE u1.code = 'kg' AND u2.code = 'g'
ON CONFLICT (from_unit_id, to_unit_id) DO NOTHING;

INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
SELECT u1.id, u2.id, 0.001
FROM units u1, units u2
WHERE u1.code = 'g' AND u2.code = 'kg'
ON CONFLICT (from_unit_id, to_unit_id) DO NOTHING;

INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
SELECT u1.id, u2.id, 1000
FROM units u1, units u2
WHERE u1.code = 'liter' AND u2.code = 'ml'
ON CONFLICT (from_unit_id, to_unit_id) DO NOTHING;

INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
SELECT u1.id, u2.id, 0.001
FROM units u1, units u2
WHERE u1.code = 'ml' AND u2.code = 'liter'
ON CONFLICT (from_unit_id, to_unit_id) DO NOTHING;

INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
SELECT u1.id, u2.id, 12
FROM units u1, units u2
WHERE u1.code = 'dozen' AND u2.code = 'piece'
ON CONFLICT (from_unit_id, to_unit_id) DO NOTHING;

INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
SELECT u1.id, u2.id, 0.0833333
FROM units u1, units u2
WHERE u1.code = 'piece' AND u2.code = 'dozen'
ON CONFLICT (from_unit_id, to_unit_id) DO NOTHING;

-- Insert default message templates for each business
INSERT INTO message_templates (business_id, name, template, type, language)
SELECT 
  id AS business_id,
  'Default Order Template',
  '*New Order from {business_name}*\n\n*Delivery:* {delivery_date} {delivery_time}\n\n*Items:*\n{items}\n\n*Subtotal:* ${subtotal}\n*VAT (5%):* ${vat}\n*Total:* ${total}\n\n{note}\n\n*Please respond to confirm this order.*',
  'order',
  'en'
FROM businesses
WHERE NOT EXISTS (
  SELECT 1 FROM message_templates 
  WHERE business_id = businesses.id AND type = 'order' AND language = 'en'
);

INSERT INTO message_templates (business_id, name, template, type, language)
SELECT 
  id AS business_id,
  'Order Reminder Template',
  'Hello from {business_name},\n\nThis is a friendly reminder about your pending order #{order_number}.\n\nPlease let us know if you can confirm delivery for {delivery_date} at {delivery_time}.\n\nThank you!',
  'reminder',
  'en'
FROM businesses
WHERE NOT EXISTS (
  SELECT 1 FROM message_templates 
  WHERE business_id = businesses.id AND type = 'reminder' AND language = 'en'
);

