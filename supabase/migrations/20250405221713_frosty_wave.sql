/*
  # WhatsApp Integration for External Suppliers

  1. New Tables
    - `external_supplier_preferences`
      - `id` (uuid, primary key)
      - `business_id` (uuid, foreign key to businesses)
      - `supplier_id` (uuid, foreign key to suppliers)
      - `whatsapp_phone` (text) - The WhatsApp phone number of the supplier
      - `preferred_language` (text) - Language preference for templates
      - `order_template` (text) - Custom order template text
      - `auto_send` (boolean) - Whether to automatically send orders via WhatsApp
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

    - `external_message_logs`
      - `id` (uuid, primary key)
      - `business_id` (uuid, foreign key to businesses)
      - `supplier_id` (uuid, foreign key to suppliers)
      - `conversation_id` (uuid, foreign key to conversations)
      - `direction` (text) - 'inbound' or 'outbound'
      - `channel` (text) - 'whatsapp', 'email', 'sms'
      - `content` (text)
      - `message_id` (text) - External message ID from WhatsApp
      - `status` (text) - 'sent', 'delivered', 'read', 'failed'
      - `metadata` (jsonb) - Additional metadata
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on both tables
    - Add policies for authenticated users to manage their own data
*/
-- Create external_supplier_preferences table
CREATE TABLE IF NOT EXISTS external_supplier_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
  supplier_id uuid REFERENCES suppliers(id) ON DELETE CASCADE NOT NULL,
  whatsapp_phone text NOT NULL,
  preferred_language text DEFAULT 'en',
  order_template text,
  auto_send boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(business_id, supplier_id)
);

-- Create external_message_logs table
CREATE TABLE IF NOT EXISTS external_message_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
  supplier_id uuid REFERENCES suppliers(id) ON DELETE CASCADE NOT NULL,
  conversation_id uuid REFERENCES conversations(id) ON DELETE CASCADE,
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  channel text NOT NULL CHECK (channel IN ('whatsapp', 'email', 'sms')),
  content text NOT NULL,
  message_id text,
  status text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'delivered', 'read', 'failed')),
  metadata jsonb,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS on both tables
ALTER TABLE external_supplier_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE external_message_logs ENABLE ROW LEVEL SECURITY;

-- Create policies for external_supplier_preferences
CREATE POLICY "Users can manage their external supplier preferences"
  ON external_supplier_preferences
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

-- Create policies for external_message_logs
CREATE POLICY "Users can manage their external message logs"
  ON external_message_logs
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
CREATE OR REPLACE FUNCTION update_external_supplier_preferences_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for external_supplier_preferences
CREATE TRIGGER update_external_supplier_preferences_updated_at
  BEFORE UPDATE ON external_supplier_preferences
  FOR EACH ROW
  EXECUTE FUNCTION update_external_supplier_preferences_updated_at();

-- Create function to sync external messages with conversations
CREATE OR REPLACE FUNCTION sync_external_message_to_conversation()
RETURNS TRIGGER AS $$
DECLARE
  v_conversation_id uuid;
  v_sender_id uuid;
  v_sender_type text;
BEGIN
  -- Find or create conversation
  SELECT id INTO v_conversation_id FROM conversations 
  WHERE business_id = NEW.business_id AND supplier_id = NEW.supplier_id;
  
  IF v_conversation_id IS NULL THEN
    INSERT INTO conversations (business_id, supplier_id, last_message, last_message_time)
    VALUES (NEW.business_id, NEW.supplier_id, NEW.content, NEW.created_at)
    RETURNING id INTO v_conversation_id;
  END IF;
  
  -- Update the conversation_id in the external_message_logs
  NEW.conversation_id := v_conversation_id;
  
  -- Determine sender information
  IF NEW.direction = 'inbound' THEN
    -- For inbound messages, sender is the supplier
    v_sender_id := NEW.supplier_id;
    v_sender_type := 'supplier';
  ELSE
    -- For outbound messages, get the business owner as sender
    SELECT user_id INTO v_sender_id FROM businesses WHERE id = NEW.business_id;
    v_sender_type := 'user';
  END IF;
  
  -- Create a corresponding message in the messages table
  INSERT INTO messages (
    conversation_id,
    sender_id,
    sender_type,
    content,
    status,
    created_at
  ) VALUES (
    v_conversation_id,
    v_sender_id,
    v_sender_type,
    NEW.content,
    NEW.status,
    NEW.created_at
  );
  
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for external_message_logs
CREATE TRIGGER sync_external_message_before_insert
  BEFORE INSERT ON external_message_logs
  FOR EACH ROW
  EXECUTE FUNCTION sync_external_message_to_conversation();

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS external_supplier_preferences_business_id_idx ON external_supplier_preferences(business_id);
CREATE INDEX IF NOT EXISTS external_supplier_preferences_supplier_id_idx ON external_supplier_preferences(supplier_id);
CREATE INDEX IF NOT EXISTS external_message_logs_business_id_idx ON external_message_logs(business_id);
CREATE INDEX IF NOT EXISTS external_message_logs_supplier_id_idx ON external_message_logs(supplier_id);
CREATE INDEX IF NOT EXISTS external_message_logs_conversation_id_idx ON external_message_logs(conversation_id);
CREATE INDEX IF NOT EXISTS external_message_logs_created_at_idx ON external_message_logs(created_at);
