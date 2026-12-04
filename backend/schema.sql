-- LedgerPulse Single Immutable Double-Entry Ledger Schema (Supabase / PostgreSQL)
-- Matches Slide 4: Single immutable ledger with role-scoped JWTs across Personal, Family & MSME tiers.

CREATE TABLE IF NOT EXISTS ledger_transactions (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  uuid TEXT UNIQUE NOT NULL, -- UUIDv4 idempotency key for offline SQLite outbox sync
  tier TEXT NOT NULL CHECK (tier IN ('personal', 'family', 'msme')),
  type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
  merchant TEXT NOT NULL,
  category TEXT NOT NULL,
  ml_confidence INTEGER NOT NULL DEFAULT 90,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('UPI', 'Cash', 'Credit (AR/AP)')),
  dedupe_hash TEXT NOT NULL,
  timestamp_label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'synced' CHECK (status IN ('synced', 'queued', 'blocked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ledger_tier_created ON ledger_transactions (tier, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ledger_dedupe_hash ON ledger_transactions (dedupe_hash);

CREATE TABLE IF NOT EXISTS teen_approval_requests (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  teen_name TEXT NOT NULL,
  merchant TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL,
  daily_cap NUMERIC(12, 2) NOT NULL,
  spent_today NUMERIC(12, 2) NOT NULL DEFAULT 0,
  timestamp_label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'denied')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS anomaly_alerts (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('duplicate_hash', 'isolation_forest')),
  title TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL,
  merchant TEXT NOT NULL,
  reason TEXT NOT NULL,
  timestamp_label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'blocked', 'overridden', 'confirmed', 'flagged')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  business_name TEXT,
  starting_mode TEXT NOT NULL DEFAULT 'all' CHECK (starting_mode IN ('all', 'family_gate', 'msme_only')),
  safety_buffer NUMERIC(12, 2) NOT NULL DEFAULT 10000,
  teen_daily_cap NUMERIC(12, 2) NOT NULL DEFAULT 500,
  offline_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  duplicate_guard_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS budgets (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  tier TEXT NOT NULL CHECK (tier IN ('personal', 'family', 'msme')),
  category TEXT NOT NULL,
  monthly_limit NUMERIC(12, 2) NOT NULL CHECK (monthly_limit > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS savings_goals (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('personal', 'family', 'msme')),
  target_amount NUMERIC(12, 2) NOT NULL CHECK (target_amount > 0),
  saved_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (saved_amount >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
