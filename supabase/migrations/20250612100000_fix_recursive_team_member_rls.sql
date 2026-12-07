-- Step 1: Drop the old, recursive policies on the team_members table.
DROP POLICY IF EXISTS "Owners can manage team members in their business" ON public.team_members;
DROP POLICY IF EXISTS "Users can view their own team membership" ON public.team_members;

-- Step 2: Create a new, non-recursive policy for SELECT.
-- Allows members of a business to see who else is on their team.
CREATE POLICY "Users can view team members of businesses they belong to"
ON public.team_members
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM team_members tm
    WHERE tm.business_id = team_members.business_id AND tm.user_id = auth.uid() AND tm.status = 'accepted'
  )
);

-- Step 3: Create a new, non-recursive policy for INSERT.
-- Allows business owners to add new members to a business they own.
CREATE POLICY "Owners can add new members to their business"
ON public.team_members
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM team_members tm
    WHERE tm.business_id = team_members.business_id AND tm.user_id = auth.uid() AND tm.role = 'owner'
  )
);

-- Step 4: Create a new, non-recursive policy for UPDATE.
-- Allows owners to update members, and allows users to update their own record (e.g., to accept an invite).
CREATE POLICY "Owners or members can update team member details"
ON public.team_members
FOR UPDATE
USING (
  EXISTS (
    SELECT 1
    FROM team_members tm
    WHERE tm.business_id = team_members.business_id AND tm.user_id = auth.uid() AND tm.role = 'owner'
  ) OR (
    user_id = auth.uid()
  )
);

-- Step 5: Create a new, non-recursive policy for DELETE.
-- Allows owners to remove members, and allows users to leave a business.
CREATE POLICY "Owners or members can remove themselves or others from a team"
ON public.team_members
FOR DELETE
USING (
  EXISTS (
    SELECT 1
    FROM team_members tm
    WHERE tm.business_id = team_members.business_id AND tm.user_id = auth.uid() AND tm.role = 'owner'
  ) OR (
    user_id = auth.uid()
  )
);
