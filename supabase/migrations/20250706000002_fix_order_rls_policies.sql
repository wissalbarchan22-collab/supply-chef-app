
-- Drop the old, restrictive policy for reading orders
DROP POLICY IF EXISTS "Allow suppliers to read their orders" ON public.orders;

-- Create a new, corrected policy that allows supplier members to read their orders regardless of status
CREATE POLICY "Allow suppliers to read their orders"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.suppliers s
      WHERE s.id = orders.supplier_id AND public.is_accepted_member(s.business_id)
    )
  );

-- Also, let's ensure the UPDATE policy is correct and doesn't also check for status.
-- It should just check if the user is a member of the supplier's business.
DROP POLICY IF EXISTS "Allow users to update orders in their business" ON public.orders;
CREATE POLICY "Allow users to update orders in their business"
  ON public.orders
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.suppliers s
      WHERE s.id = orders.supplier_id AND public.is_accepted_member(s.business_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.suppliers s
      WHERE s.id = orders.supplier_id AND public.is_accepted_member(s.business_id)
    )
  );

