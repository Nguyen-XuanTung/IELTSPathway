CREATE TABLE IF NOT EXISTS auth_rate_limits (
  ip TEXT PRIMARY KEY,
  failures_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO schema_migrations (version, name, applied_at)
VALUES (3, '003_auth_rate_limits', '2026-12-04T00:00:00.000Z');

ALTER TABLE content_items ADD COLUMN topic TEXT NOT NULL DEFAULT '';
ALTER TABLE content_items ADD COLUMN difficulty TEXT NOT NULL DEFAULT '';
ALTER TABLE content_items ADD COLUMN sub_type TEXT NOT NULL DEFAULT '';
ALTER TABLE content_items ADD COLUMN extra_key TEXT NOT NULL DEFAULT '';
ALTER TABLE content_items ADD COLUMN search_text TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_content_col_lookup
  ON content_items(collection, sub_type, extra_key, topic, difficulty, sort_order);
