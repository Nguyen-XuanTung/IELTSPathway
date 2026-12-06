-- Migration v5: 005_english_discovery
CREATE TABLE IF NOT EXISTS discovery_item_states (
  item_key TEXT PRIMARY KEY,
  item_type TEXT NOT NULL,
  item_id TEXT NOT NULL,
  consume_status TEXT NOT NULL DEFAULT 'unseen',
  practiced INTEGER NOT NULL DEFAULT 0,
  saved INTEGER NOT NULL DEFAULT 0,
  revisit_requested INTEGER NOT NULL DEFAULT 0,
  manual_override INTEGER NOT NULL DEFAULT 0,
  active_level TEXT NOT NULL DEFAULT 'developing',
  position_json TEXT NOT NULL DEFAULT '{}',
  comprehension_score INTEGER,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_discovery_states_status
  ON discovery_item_states(consume_status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_discovery_states_saved
  ON discovery_item_states(saved, updated_at DESC);

CREATE TABLE IF NOT EXISTS discovery_highlights_notes (
  id TEXT PRIMARY KEY,
  item_key TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'developing',
  quote_text TEXT NOT NULL,
  note_text TEXT NOT NULL DEFAULT '',
  color_tag TEXT NOT NULL DEFAULT 'amber',
  paragraph_idx INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_discovery_notes_item
  ON discovery_highlights_notes(item_key, created_at DESC);

CREATE TABLE IF NOT EXISTS discovery_collections (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  item_keys_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS discovery_profile (
  id TEXT PRIMARY KEY,
  reading_support_level INTEGER NOT NULL DEFAULT 2,
  video_support_level INTEGER NOT NULL DEFAULT 2,
  speaking_support_level INTEGER NOT NULL DEFAULT 2,
  preferred_cefr TEXT NOT NULL DEFAULT 'developing',
  preferred_topics_json TEXT NOT NULL DEFAULT '[]',
  muted_topics_json TEXT NOT NULL DEFAULT '[]',
  reader_font_scale INTEGER NOT NULL DEFAULT 100,
  reader_line_spacing REAL NOT NULL DEFAULT 1.75,
  reader_theme TEXT NOT NULL DEFAULT 'paper',
  just_read_default INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS discovery_context_cards (
  card_id TEXT PRIMARY KEY,
  phrase_en TEXT NOT NULL,
  original_sentence_en TEXT NOT NULL,
  simple_en TEXT NOT NULL DEFAULT '',
  meaning_vi TEXT NOT NULL,
  collocations_json TEXT NOT NULL DEFAULT '[]',
  source_item_key TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
