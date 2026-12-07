-- Enable RLS on the table if not already enabled
ALTER TABLE public.supplier_customer_relationships ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist, to avoid errors on re-run
DROP POLICY IF EXISTS "Allow members to view their relationships" ON public.supplier_customer_relationships;
DROP POLICY IF EXISTS "Allow supplier members to update their relationships" ON public.supplier_customer_relationships;

-- RLS Policy for SELECT
-- Allows members of either the supplier or customer business to view the relationship.
CREATE POLICY "Allow members to view their relationships"
ON public.supplier_customer_relationships
FOR SELECT
TO authenticated
USING (
  is_accepted_member(supplier_business_id) OR
  is_accepted_member(customer_business_id)
);

-- RLS Policy for UPDATE
-- Allows only members of the supplier business to update the relationship details.
CREATE POLICY "Allow supplier members to update their relationships"
ON public.supplier_customer_relationships
FOR UPDATE
TO authenticated
USING (is_accepted_member(supplier_business_id))
WITH CHECK (is_accepted_member(supplier_business_id));
