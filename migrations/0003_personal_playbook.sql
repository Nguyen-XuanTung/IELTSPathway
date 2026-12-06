-- Migration v4: 004_personal_playbook
CREATE TABLE IF NOT EXISTS playbook_user_templates (
  id TEXT PRIMARY KEY,
  base_template_id TEXT,
  skill TEXT NOT NULL,
  group_key TEXT NOT NULL,
  level INTEGER NOT NULL DEFAULT 2,
  title TEXT NOT NULL,
  role_tag TEXT NOT NULL DEFAULT 'custom',
  is_favorite INTEGER NOT NULL DEFAULT 0,
  sections_json TEXT NOT NULL DEFAULT '[]',
  personal_notes_vi TEXT NOT NULL DEFAULT '',
  current_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_playbook_user_tpl_skill
  ON playbook_user_templates(skill, group_key, role_tag);

CREATE TABLE IF NOT EXISTS playbook_template_versions (
  id TEXT PRIMARY KEY,
  user_template_id TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  snapshot_json TEXT NOT NULL,
  change_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_playbook_tpl_ver
  ON playbook_template_versions(user_template_id, version_number DESC);

CREATE TABLE IF NOT EXISTS playbook_item_states (
  item_key TEXT PRIMARY KEY,
  item_type TEXT NOT NULL,
  item_id TEXT NOT NULL,
  skill TEXT NOT NULL,
  group_key TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'unseen',
  role_tag TEXT NOT NULL DEFAULT 'none',
  is_favorite INTEGER NOT NULL DEFAULT 0,
  viewed_count INTEGER NOT NULL DEFAULT 0,
  frame_recall_hits INTEGER NOT NULL DEFAULT 0,
  sentence_recall_hits INTEGER NOT NULL DEFAULT 0,
  correct_use_hits INTEGER NOT NULL DEFAULT 0,
  adaptation_hits INTEGER NOT NULL DEFAULT 0,
  stage_reached INTEGER NOT NULL DEFAULT 0,
  stability REAL NOT NULL DEFAULT 0,
  difficulty REAL NOT NULL DEFAULT 5,
  scheduled_days REAL NOT NULL DEFAULT 0,
  reps INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  fsrs_state TEXT NOT NULL DEFAULT 'new',
  last_review_at TEXT,
  due_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_playbook_state_status
  ON playbook_item_states(item_type, status);

CREATE INDEX IF NOT EXISTS idx_playbook_state_role
  ON playbook_item_states(skill, group_key, role_tag);

CREATE INDEX IF NOT EXISTS idx_playbook_state_due
  ON playbook_item_states(due_at);

CREATE TABLE IF NOT EXISTS playbook_personal_stories (
  id TEXT PRIMARY KEY,
  base_story_id TEXT,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  summary_vi TEXT NOT NULL,
  slot_values_json TEXT NOT NULL DEFAULT '{}',
  one_minute_notes_json TEXT NOT NULL DEFAULT '[]',
  custom_script_en TEXT NOT NULL DEFAULT '',
  custom_script_vi TEXT NOT NULL DEFAULT '',
  english_keywords_json TEXT NOT NULL DEFAULT '[]',
  linked_cue_cards_json TEXT NOT NULL DEFAULT '[]',
  is_favorite INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_playbook_stories_cat
  ON playbook_personal_stories(category, updated_at DESC);

CREATE TABLE IF NOT EXISTS playbook_practice_attempts (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  template_id TEXT,
  stage INTEGER NOT NULL DEFAULT 1,
  support_mode TEXT NOT NULL,
  user_output TEXT NOT NULL DEFAULT '',
  diagnostics_json TEXT NOT NULL DEFAULT '{}',
  passed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_playbook_attempts_target
  ON playbook_practice_attempts(target_type, target_id, created_at DESC);

INSERT OR IGNORE INTO schema_migrations (version, name, applied_at)
VALUES (4, '004_personal_playbook', '2026-12-06T00:00:00.000Z');
