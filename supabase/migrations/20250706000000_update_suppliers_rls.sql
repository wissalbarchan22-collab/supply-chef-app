-- Drop the existing policy if it exists
DROP POLICY IF EXISTS "Users can manage their own suppliers" ON public.suppliers;

-- Create a new policy that allows any accepted member to manage suppliers
CREATE POLICY "Users can manage their own suppliers"
  ON public.suppliers
  FOR ALL
  TO authenticated
  USING (
    public.is_accepted_member(business_id) OR is_internal = true
  )
  WITH CHECK (
    public.is_accepted_member(business_id) OR is_internal = true
  );
