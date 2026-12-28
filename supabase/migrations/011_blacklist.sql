-- Global Do-Not-Contact / Blacklist table for lead hygiene
CREATE TABLE IF NOT EXISTS lead_blacklist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('linkedin_url', 'company', 'domain')),
  value TEXT NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, entry_type, value)
);

CREATE INDEX IF NOT EXISTS idx_lead_blacklist_user_id ON lead_blacklist(user_id);

ALTER TABLE lead_blacklist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own blacklist"
  ON lead_blacklist
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
