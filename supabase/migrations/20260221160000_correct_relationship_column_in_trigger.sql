-- Final corrected function to handle relationship creation, using the correct 'relationship' column
CREATE OR REPLACE FUNCTION public.handle_first_order_relationship()
RETURNS TRIGGER AS $$
DECLARE
    v_supplier_record RECORD;
BEGIN
    -- Look up the supplier's full record from the suppliers table
    SELECT * INTO v_supplier_record
    FROM public.suppliers
    WHERE id = NEW.supplier_id;

    -- Only proceed if the supplier is explicitly marked as internal
    IF v_supplier_record.is_internal = true THEN
        -- Check if a relationship already exists between the supplier's business and the customer's (restaurant's) business
        IF NOT EXISTS (
            SELECT 1
            FROM public.supplier_customer_relationships
            WHERE supplier_business_id = v_supplier_record.business_id
              AND customer_business_id = NEW.business_id
        ) THEN
            -- If no relationship exists, insert a new one.
            -- The supplier_business_id is the business_id from the suppliers table.
            -- The customer_business_id is the business_id from the orders table (the restaurant).
            INSERT INTO public.supplier_customer_relationships (
                supplier_business_id,
                customer_business_id,
                relationship, -- CORRECTED: This was 'status'
                relationship_origin
            )
            VALUES (
                v_supplier_record.business_id, 
                NEW.business_id,             
                'accepted', -- The intended value for the relationship
                'restaurant_ordered'
            );
        END IF;
    END IF;

    -- Always return NEW to allow the original insert operation to complete
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop and recreate the trigger to ensure it uses the updated function logic
DROP TRIGGER IF EXISTS on_first_order_create_relationship ON public.orders;
CREATE TRIGGER on_first_order_create_relationship
AFTER INSERT ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.handle_first_order_relationship();
