
CREATE OR REPLACE FUNCTION handle_incoming_message(
    p_business_id UUID,
    p_supplier_id UUID,
    p_content TEXT,
    p_media_url TEXT,
    p_message_id TEXT,
    p_last_message TEXT
)
RETURNS void AS $$
DECLARE
    v_conversation_id UUID;
BEGIN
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
        message_id
    ) VALUES (
        p_business_id, 
        p_supplier_id, 
        v_conversation_id, 
        'inbound', 
        'whatsapp', 
        p_content, 
        p_media_url, 
        'received', 
        p_message_id
    );
END;
$$ LANGUAGE plpgsql;
