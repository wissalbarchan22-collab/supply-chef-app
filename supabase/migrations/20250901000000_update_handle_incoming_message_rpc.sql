
CREATE OR REPLACE FUNCTION handle_incoming_message(
    p_business_id UUID,
    p_supplier_id UUID,
    p_content TEXT DEFAULT NULL,
    p_media_url TEXT DEFAULT NULL,
    p_message_id TEXT DEFAULT NULL,
    p_last_message TEXT DEFAULT '', -- FIX: Added DEFAULT '' to resolve PostgreSQL error
    p_direction TEXT DEFAULT 'inbound',
    p_order_id UUID DEFAULT NULL
)
RETURNS void AS $$
DECLARE
    v_conversation_id UUID;
    v_status TEXT;
BEGIN
    -- Determine message status based on direction
    IF p_direction = 'outbound' THEN
        v_status := 'sent';
    ELSE
        v_status := 'received_text';
    END IF;

    -- Find the conversation ID
    SELECT id INTO v_conversation_id
    FROM conversations
    WHERE business_id = p_business_id AND supplier_id = p_supplier_id;

    -- If no conversation exists, create one
    IF v_conversation_id IS NULL THEN
        INSERT INTO conversations (business_id, supplier_id, last_message, last_message_time)
        VALUES (p_business_id, p_supplier_id, p_last_message, NOW())
        RETURNING id INTO v_conversation_id;
    ELSE
        -- Otherwise, update the existing conversation's last message
        UPDATE conversations
        SET last_message = p_last_message, last_message_time = NOW()
        WHERE id = v_conversation_id;
    END IF;

    -- Insert the new message into the logs
    INSERT INTO external_message_logs (
        business_id,
        supplier_id,
        conversation_id,
        direction,
        channel,
        content,
        media_url,
        status,
        message_id,
        order_id
    ) VALUES (
        p_business_id,
        p_supplier_id,
        v_conversation_id,
        p_direction,
        'whatsapp',
        COALESCE(p_content, ''),
        p_media_url,
        v_status,
        p_message_id,
        p_order_id
    );
END;
$$ LANGUAGE plpgsql;
