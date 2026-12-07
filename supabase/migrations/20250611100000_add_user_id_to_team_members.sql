-- Step 1: Add the user_id column to link team members to authenticated users
ALTER TABLE public.team_members
ADD COLUMN user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- Step 2: Create an index for better query performance
CREATE INDEX IF NOT EXISTS team_members_user_id_idx ON public.team_members(user_id);

-- Step 3: Drop the old, problematic RLS policy from the previous migration.
-- This policy was causing the indirect 'permission denied for table users' error
-- by referencing the 'businesses' table's user_id.
DROP POLICY IF EXISTS "Users can manage their team members" ON public.team_members;
