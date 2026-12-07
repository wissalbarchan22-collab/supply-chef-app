/*
  # Create team members table and invitation system

  1. New Tables
    - `team_members`
      - `id` (uuid, primary key)
      - `business_id` (uuid, foreign key to businesses)
      - `name` (text)
      - `email` (text)
      - `phone` (text)
      - `role` (text)
      - `invite_code` (text)
      - `status` (text) - 'pending' or 'active'
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on team_members table
    - Add policies for authenticated users to manage their team members
*/

CREATE TABLE IF NOT EXISTS team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  email text,
  phone text NOT NULL,
  role text NOT NULL DEFAULT 'staff',
  invite_code text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;

-- Policy to allow businesses to manage their team members
CREATE POLICY "Users can manage their team members"
  ON team_members
  FOR ALL
  TO authenticated
  USING (
    business_id IN (
      SELECT id FROM businesses WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    business_id IN (
      SELECT id FROM businesses WHERE user_id = auth.uid()
    )
  );

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS team_members_business_id_idx ON team_members(business_id);
CREATE INDEX IF NOT EXISTS team_members_invite_code_idx ON team_members(invite_code);
CREATE INDEX IF NOT EXISTS team_members_status_idx ON team_members(status);
