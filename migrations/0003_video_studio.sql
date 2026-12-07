CREATE TABLE IF NOT EXISTS studio_projects (
 id TEXT PRIMARY KEY, owner_telegram_user_id TEXT NOT NULL, title TEXT NOT NULL,
 project_json TEXT NOT NULL DEFAULT '{"clips":[]}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_studio_projects_owner_updated ON studio_projects(owner_telegram_user_id, updated_at DESC);
CREATE TABLE IF NOT EXISTS video_rights_reviews (
 id TEXT PRIMARY KEY, video_id TEXT NOT NULL UNIQUE REFERENCES video_records(id) ON DELETE CASCADE,
 reviewer_telegram_user_id TEXT NOT NULL, decision TEXT NOT NULL CHECK (decision IN ('verified','rejected')),
 evidence_note TEXT NOT NULL, reviewed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_video_rights_reviews_reviewer ON video_rights_reviews(reviewer_telegram_user_id, reviewed_at DESC);