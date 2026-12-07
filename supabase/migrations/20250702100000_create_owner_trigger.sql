-- Step 1: Define the function to create an owner in team_members.
-- Using CREATE OR REPLACE makes the script re-runnable.
-- SECURITY DEFINER gives the function the necessary permissions to read from auth.users.
CREATE OR REPLACE FUNCTION public.create_owner_for_new_business()
RETURNS TRIGGER AS $$
BEGIN
  -- Check if a team member already exists for this business and user
  IF NOT EXISTS (
    SELECT 1
    FROM public.team_members
    WHERE business_id = NEW.id AND user_id = auth.uid()
  ) THEN
    INSERT INTO public.team_members (business_id, user_id, name, phone, email, role, status)
    VALUES (
      NEW.id,
      auth.uid(),
      -- Fetch the user's name, phone, and email from the auth schema.
      (SELECT raw_user_meta_data->>'full_name' FROM auth.users WHERE id = auth.uid()),
      (SELECT raw_user_meta_data->>'phone' FROM auth.users WHERE id = auth.uid()),
      (SELECT email FROM auth.users WHERE id = auth.uid()),
      'owner',
      'accepted'
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Step 2: Drop the existing trigger if it exists.
DROP TRIGGER IF EXISTS on_business_created ON public.businesses;

-- Step 3: Create the trigger that calls the function after a new business is inserted.
CREATE TRIGGER on_business_created
AFTER INSERT ON public.businesses
FOR EACH ROW
EXECUTE FUNCTION public.create_owner_for_new_business();
