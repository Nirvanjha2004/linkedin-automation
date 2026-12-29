-- Phase 1–5 AI Co-Pilot schema (additive & backwards-compatible)

-- 1. Lead intelligence fields
ALTER TABLE leads
  ADD COLUMN IF NOT EXISTS icp_score INTEGER CHECK (icp_score IS NULL OR (icp_score >= 0 AND icp_score <= 100)),
  ADD COLUMN IF NOT EXISTS icp_reason TEXT,
  ADD COLUMN IF NOT EXISTS ai_icebreaker TEXT,
  ADD COLUMN IF NOT EXISTS ai_voice_script TEXT,
  ADD COLUMN IF NOT EXISTS ai_researched_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_leads_icp_score ON leads(icp_score);

-- 2. Conversation intelligence fields (sentiment, recap, auto-snooze)
ALTER TABLE conversations
  ADD COLUMN IF NOT EXISTS ai_sentiment TEXT,
  ADD COLUMN IF NOT EXISTS ai_summary TEXT,
  ADD COLUMN IF NOT EXISTS ai_next_step TEXT,
  ADD COLUMN IF NOT EXISTS snoozed_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS snooze_reason TEXT;

-- 3. Webhook AI enrichment & warm-only filter
ALTER TABLE webhooks
  ADD COLUMN IF NOT EXISTS ai_enrich BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS warm_only BOOLEAN NOT NULL DEFAULT false;

-- 4. Per-user AI Co-Pilot settings (ICP, offer, tone, optional BYOK key encrypted with app crypto)
CREATE TABLE IF NOT EXISTS ai_settings (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  icp_description TEXT NOT NULL DEFAULT '',
  offer_context TEXT NOT NULL DEFAULT '',
  default_tone TEXT NOT NULL DEFAULT 'founder' CHECK (default_tone IN ('casual', 'direct', 'founder')),
  provider TEXT NOT NULL DEFAULT 'auto' CHECK (provider IN ('auto', 'openai', 'gemini', 'anthropic')),
  api_key_encrypted TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE ai_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own AI settings"
  ON ai_settings
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 5. Personal MCP API keys (SHA-256 hash stored, plaintext shown only once)
CREATE TABLE IF NOT EXISTS mcp_api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Default MCP Client',
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mcp_api_keys_user_id ON mcp_api_keys(user_id);

ALTER TABLE mcp_api_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own MCP API keys"
  ON mcp_api_keys
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
