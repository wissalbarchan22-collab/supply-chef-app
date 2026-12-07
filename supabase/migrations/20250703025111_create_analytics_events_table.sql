-- Create the analytics_events table
CREATE TABLE public.analytics_events (
  id bigserial PRIMARY KEY,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  user_id uuid REFERENCES auth.users(id),
  business_id uuid,
  category text,
  action text,
  label text,
  value numeric,
  properties jsonb
);

-- Enable Row Level Security on the new table
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

-- RLS Policies for analytics_events

-- Allow users to insert events for themselves
CREATE POLICY "Allow users to insert their own analytics events"
  ON public.analytics_events
  FOR INSERT
  WITH CHECK (
    user_id = auth.uid() AND
    is_accepted_member(business_id)
  );

-- Restrict read access to admins
CREATE POLICY "Allow admins to read all analytics events"
  ON public.analytics_events
  FOR SELECT
  USING (
    (get_my_claim('role'::text)) = '"admin"'::jsonb
  );

-- Disable updates and deletes for everyone to maintain data integrity
CREATE POLICY "Disallow updates on analytics events"
  ON public.analytics_events
  FOR UPDATE
  USING (false);

CREATE POLICY "Disallow deletes on analytics events"
  ON public.analytics_events
  FOR DELETE
  USING (false);

-- Grant usage permissions to the authenticated role
GRANT USAGE ON SEQUENCE analytics_events_id_seq TO authenticated;
GRANT SELECT, INSERT ON TABLE public.analytics_events TO authenticated;
