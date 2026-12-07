-- Step 0: Drop old create_inventory_alert function
DROP FUNCTION IF EXISTS public.create_inventory_alert(
    UUID, UUID, UUID, TEXT, JSONB
);

-- Step 1: Remove old triggers on inventory_items
DO $$
DECLARE
    trigger_name_to_drop TEXT;
BEGIN
    FOR trigger_name_to_drop IN
        SELECT trigger_name
        FROM information_schema.triggers
        WHERE event_object_table = 'inventory_items'
          AND trigger_schema = 'public'
    LOOP
        EXECUTE 'DROP TRIGGER IF EXISTS ' || quote_ident(trigger_name_to_drop) || ' ON public.inventory_items;';
        RAISE NOTICE 'Dropped old trigger: %', trigger_name_to_drop;
    END LOOP;
END $$;

-- Step 2: New unified trigger function
CREATE OR REPLACE FUNCTION public.handle_inventory_alerts()
RETURNS TRIGGER AS $$
DECLARE
    notification_type TEXT;
    notification_payload JSONB;
    days_until_expiry INT;
    item_details RECORD;
    team_member RECORD;
BEGIN
    -- Fetch item details from inventory_items
    SELECT name, unit
    INTO item_details
    FROM public.inventory_items
    WHERE id = NEW.id;  -- Use NEW.id because this is row from inventory_items

    -- Determine notification type on quantity changes
    IF TG_OP = 'UPDATE' AND NEW.quantity IS DISTINCT FROM OLD.quantity THEN
        IF NEW.quantity <= NEW.threshold THEN
            notification_type := 'critical_stock';
        ELSIF NEW.quantity < NEW.par_level THEN
            notification_type := 'low_stock';
        ELSIF NEW.quantity > NEW.par_level * 1.5 THEN
            notification_type := 'overstock';
        END IF;
    END IF;

    -- Determine expiry notification type
    IF NEW.end_date IS NOT NULL
       AND (TG_OP = 'INSERT' OR NEW.end_date IS DISTINCT FROM OLD.end_date) THEN
        days_until_expiry := (NEW.end_date::date - current_date);
        IF days_until_expiry <= 2 AND days_until_expiry >= 0 THEN
            notification_type := 'expiring_soon';
        END IF;
    END IF;

    -- No alert → exit
    IF notification_type IS NULL THEN
        RETURN NEW;
    END IF;

    -- Build notification payload
    notification_payload := jsonb_build_object(
        'itemName', item_details.name,
        'currentStock', NEW.quantity,
        'minLevel', NEW.threshold,
        'parLevel', NEW.par_level,
        'unit', item_details.unit,
        'daysUntilExpiry', days_until_expiry
    );

    -- Insert one notification per team member
    FOR team_member IN
        SELECT user_id FROM public.team_members WHERE business_id = NEW.business_id
    LOOP
        INSERT INTO public.notifications (
            business_id,
            user_id,
            type,
            title,
            message,
            payload,
            item_id,
            read,
            created_at
        ) VALUES (
            NEW.business_id,
            team_member.user_id,
            notification_type,
            NULL,  -- title empty, frontend handles translation
            NULL,  -- message empty
            notification_payload,
            NEW.id,
            FALSE,
            NOW()
        );
    END LOOP;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 3: Create new trigger for inventory_items table
CREATE TRIGGER on_inventory_item_change
AFTER INSERT OR UPDATE OF quantity, end_date, threshold, par_level, notifications_enabled
ON public.inventory_items
FOR EACH ROW
WHEN (NEW.notifications_enabled = TRUE)
EXECUTE FUNCTION public.handle_inventory_alerts();