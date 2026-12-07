CREATE OR REPLACE FUNCTION public.is_business_owner(p_business_id uuid)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM public.team_members
    WHERE business_id = p_business_id
      AND user_id = auth.uid()
      AND role = 'owner'
      AND status = 'accepted'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
