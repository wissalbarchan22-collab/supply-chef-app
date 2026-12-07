/*
  # Add support for interactive buttons in WhatsApp messages

  1. Changes
    - Add `use_interactive_buttons` column to `external_supplier_preferences` table
    - Update the order status update function to handle button responses
*/

-- Add use_interactive_buttons column to external_supplier_preferences if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'external_supplier_preferences' AND column_name = 'use_interactive_buttons'
  ) THEN
    ALTER TABLE external_supplier_preferences ADD COLUMN use_interactive_buttons boolean DEFAULT true;
  END IF;
END $$;

-- Update the function to handle button responses
CREATE OR REPLACE FUNCTION update_order_status_from_message()
RETURNS TRIGGER AS $$
DECLARE
  v_business_id uuid;
  v_supplier_id uuid;
  v_keyword text;
  v_status text;
  v_order_id uuid;
  v_button_id text;
BEGIN
  -- Only process inbound messages
  IF NEW.direction != 'inbound' THEN
    RETURN NEW;
  END IF;
  
  -- Get conversation details
  SELECT business_id, supplier_id INTO v_business_id, v_supplier_id
  FROM conversations
  WHERE id = NEW.conversation_id;
  
  -- Check if this is a button response
  IF NEW.metadata IS NOT NULL AND NEW.metadata->>'buttonResponse' IS NOT NULL THEN
    v_button_id := NEW.metadata->'buttonResponse'->>'id';
    
    -- Map button ID directly to status
    IF v_button_id = 'confirmed' THEN
      v_status := 'confirmed';
    ELSIF v_button_id = 'canceled' THEN
      v_status := 'canceled';
    ELSIF v_button_id = 'delivered' THEN
      v_status := 'delivered';
    END IF;
  ELSE
    -- Check if message contains any status keywords
    SELECT keyword, status INTO v_keyword, v_status
    FROM order_status_keywords
    WHERE business_id = v_business_id
      AND NEW.content ILIKE '%' || keyword || '%'
    LIMIT 1;
  END IF;
  
  -- If a status was determined, update the most recent order
  IF v_status IS NOT NULL THEN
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
        'Order #' || substring(v_order_id::text, 1, 8) || ' status changed to ' || v_status,
        'order_update',
        false
      FROM businesses
      WHERE id = v_business_id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ language 'plpgsql';

