-- Zero-PII PostgreSQL schema for MAX Mini App «Проверка на 18+»
-- Strictly stores anonymized numeric max_user_id only (NO names, birthdates, phones, or emails).

CREATE TABLE IF NOT EXISTS user_tickets (
  max_user_id BIGINT PRIMARY KEY,
  attempts_count INTEGER NOT NULL DEFAULT 0,
  starter_granted BOOLEAN NOT NULL DEFAULT FALSE,
  tickets_total INTEGER NOT NULL DEFAULT 0,
  last_verdict_id TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quiz_sessions (
  session_id TEXT PRIMARY KEY,
  max_user_id BIGINT NOT NULL REFERENCES user_tickets(max_user_id),
  total_score INTEGER NOT NULL CHECK (total_score >= 0 AND total_score <= 50),
  verdict_id TEXT NOT NULL,
  duration_ms INTEGER NOT NULL CHECK (duration_ms >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS challenges (
  code CHAR(9) PRIMARY KEY CHECK (code ~ '^c[A-Za-z0-9]{8}$'),
  sender_user_id BIGINT NOT NULL REFERENCES user_tickets(max_user_id),
  session_id TEXT NOT NULL REFERENCES quiz_sessions(session_id),
  verdict_id TEXT NOT NULL,
  claimed_by_count INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '14 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS challenge_claims (
  code CHAR(9) NOT NULL REFERENCES challenges(code) ON DELETE CASCADE,
  claimer_user_id BIGINT NOT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (code, claimer_user_id)
);
