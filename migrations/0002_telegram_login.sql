CREATE TABLE IF NOT EXISTS telegram_login_sessions (
  session_id TEXT PRIMARY KEY,
  telegram_user_id TEXT NOT NULL,
  username TEXT,
  display_name TEXT,
  phone_number TEXT,
  phone_verified INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_telegram_login_sessions_expiry ON telegram_login_sessions(expires_at);
