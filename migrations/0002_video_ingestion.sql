CREATE TABLE IF NOT EXISTS video_records (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL CHECK (source IN ('telegram_bot', 'connectchats')),
  source_id TEXT NOT NULL,
  title TEXT NOT NULL,
  caption TEXT,
  source_name TEXT NOT NULL,
  media_type TEXT NOT NULL DEFAULT 'video',
  duration_seconds INTEGER,
  mime_type TEXT,
  file_id TEXT,
  file_unique_id TEXT,
  chat_id TEXT,
  message_id TEXT,
  message_date TEXT,
  rights_status TEXT NOT NULL DEFAULT 'quarantined' CHECK (rights_status IN ('quarantined', 'verified', 'rejected')),
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(source, source_id)
);
CREATE INDEX IF NOT EXISTS idx_video_records_created_at ON video_records(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_video_records_source ON video_records(source);
CREATE INDEX IF NOT EXISTS idx_video_records_rights ON video_records(rights_status);
CREATE TABLE IF NOT EXISTS source_sync_state (
  source TEXT PRIMARY KEY CHECK (source IN ('telegram_bot', 'connectchats')),
  last_synced_at TEXT,
  last_cursor TEXT,
  last_status TEXT NOT NULL DEFAULT 'pending',
  last_error TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);