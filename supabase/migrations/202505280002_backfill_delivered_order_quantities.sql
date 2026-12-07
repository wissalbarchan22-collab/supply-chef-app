DO $$
DECLARE
    order_item_record RECORD;
    inventory_item_id uuid;
    current_quantity numeric;
    transaction_exists boolean;
BEGIN
    -- Loop through all delivered order items
    FOR order_item_record IN
        SELECT
            oi.id AS order_item_id,
            oi.order_id,
            oi.product_id,
            oi.quantity AS ordered_quantity,
            o.business_id,
            o.supplier_id
        FROM
            order_items oi
        JOIN
            orders o ON oi.order_id = o.id
        WHERE
            o.status = 'delivered'
    LOOP
        -- Find the corresponding inventory item
        SELECT id, quantity INTO inventory_item_id, current_quantity
        FROM inventory_items
        WHERE item_id = order_item_record.product_id
        AND business_id = order_item_record.business_id;

        -- Check if the inventory item was found (it should be, after running the first backfill)
        IF FOUND THEN
            -- Check if a transaction for this order item already exists
            SELECT EXISTS (
                SELECT 1
                FROM inventory_transactions
                WHERE reference_id = order_item_record.order_id
                AND reference_type = 'order'
                AND item_id = inventory_item_id
                AND quantity = order_item_record.ordered_quantity -- Optional: also match quantity
                AND transaction_type = 'purchase'
            ) INTO transaction_exists;

            -- If no transaction exists, perform the update and insert
            IF NOT transaction_exists THEN
                -- Update inventory quantity
                UPDATE inventory_items
                SET quantity = current_quantity + order_item_record.ordered_quantity
                WHERE id = inventory_item_id;

                -- Record transaction
                INSERT INTO inventory_transactions (
                    business_id,
                    item_id,
                    quantity,
                    transaction_type,
                    reference_id,
                    reference_type,
                    notes
                ) VALUES (
                    order_item_record.business_id,
                    inventory_item_id,
                    order_item_record.ordered_quantity,
                    'purchase',
                    order_item_record.order_id,
                    'order',
                    'Backfill: Order delivery from ' || (SELECT name FROM suppliers WHERE id = order_item_record.supplier_id)
                );

                -- Optional: Log the backfill action
                 INSERT INTO trigger_logs (
                   trigger_name,
                   table_name,
                   action,
                   record_id,
                   details
                 ) VALUES (
                   'backfill_delivered_order_quantities',
                   'inventory_items',
                   'BACKFILL_UPDATE',
                   inventory_item_id::text,
                   jsonb_build_object(
                     'order_id', order_item_record.order_id,
                     'product_id', order_item_record.product_id,
                     'quantity_added', order_item_record.ordered_quantity
                   )
                 );

            END IF;
        ELSE
            -- This case should ideally not happen after running the first backfill,
            -- but logging it is safe.
             INSERT INTO trigger_logs (
               trigger_name,
               table_name,
               action,
               record_id,
               details
             ) VALUES (
               'backfill_delivered_order_quantities',
               'inventory_items',
               'BACKFILL_NO_MATCH',
               order_item_record.order_id::text,
               jsonb_build_object(
                 'order_id', order_item_record.order_id,
                 'product_id', order_item_record.product_id,
                 'message', 'Backfill: No matching inventory_item found for order_item'
               )
             );
        END IF;
    END LOOP;
END $$;