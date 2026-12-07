-- Step 1: Drop any RLS policies that might depend on the user_id column.
DROP POLICY IF EXISTS "Users can manage their own businesses" ON public.businesses;

-- Step 2: Drop the foreign key constraint that links businesses.user_id to auth.users.
-- The constraint name can be found in your Supabase table definitions. It is usually 'businesses_user_id_fkey'.
ALTER TABLE public.businesses
DROP CONSTRAINT IF EXISTS businesses_user_id_fkey;

-- Step 3: Now that the dependency is removed, safely drop the user_id column.
ALTER TABLE public.businesses
DROP COLUMN IF EXISTS user_id;
