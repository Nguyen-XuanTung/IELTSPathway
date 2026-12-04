import { createRequire } from "node:module";
import type { DatabaseSync as NodeDatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { BackupBundleSchema, type BackupBundle } from "../../shared/schemas/user.js";

const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");

export type AppDatabase = NodeDatabaseSync;

export function openAppDatabase(dbPath?: string): NodeDatabaseSync {
  const resolved = path.resolve(dbPath ?? process.env.IELTS_DB_PATH ?? "data/ielts-pathway.db");
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  const db = new DatabaseSync(resolved);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  runMigrations(db);
  return db;
}

export function runMigrations(db: NodeDatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS learner_profile (
      id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL DEFAULT 'Học viên IELTS',
      target_overall_band REAL NOT NULL DEFAULT 7.5,
      daily_minutes INTEGER NOT NULL DEFAULT 60,
      theme TEXT NOT NULL DEFAULT 'light',
      manual_listening_band REAL,
      target_exam_date TEXT,
      ai_budget_monthly_usd REAL NOT NULL DEFAULT 5.0,
      ai_live_enabled INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS diagnostic_attempts (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      result_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_plans (
      id TEXT PRIMARY KEY,
      plan_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_logs (
      date TEXT PRIMARY KEY,
      minutes_studied INTEGER NOT NULL DEFAULT 0,
      tasks_completed_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lesson_progress (
      lesson_id TEXT PRIMARY KEY,
      skill TEXT NOT NULL,
      current_step INTEGER NOT NULL DEFAULT 1,
      completed INTEGER NOT NULL DEFAULT 0,
      mastery_score REAL NOT NULL DEFAULT 0,
      attempts INTEGER NOT NULL DEFAULT 0,
      last_practiced_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS writing_drafts (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      task_type TEXT NOT NULL,
      mode TEXT NOT NULL,
      outline_json TEXT NOT NULL DEFAULT '{}',
      first_draft TEXT NOT NULL DEFAULT '',
      current_text TEXT NOT NULL DEFAULT '',
      word_count INTEGER NOT NULL DEFAULT 0,
      elapsed_seconds INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS writing_revisions (
      id TEXT PRIMARY KEY,
      draft_id TEXT NOT NULL,
      task_id TEXT NOT NULL,
      version_number INTEGER NOT NULL,
      text_snapshot TEXT NOT NULL,
      word_count INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS writing_reviews (
      id TEXT PRIMARY KEY,
      draft_id TEXT NOT NULL,
      task_id TEXT NOT NULL,
      source TEXT NOT NULL,
      estimated_band REAL NOT NULL,
      review_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reading_attempts (
      id TEXT PRIMARY KEY,
      passage_or_test_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      mode TEXT NOT NULL,
      answers_json TEXT NOT NULL DEFAULT '{}',
      flagged_json TEXT NOT NULL DEFAULT '[]',
      highlights_json TEXT NOT NULL DEFAULT '[]',
      notes_json TEXT NOT NULL DEFAULT '{}',
      raw_score INTEGER,
      total_questions INTEGER NOT NULL,
      elapsed_seconds INTEGER NOT NULL DEFAULT 0,
      submitted INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS speaking_attempts (
      id TEXT PRIMARY KEY,
      prompt_id TEXT NOT NULL,
      part TEXT NOT NULL,
      mode TEXT NOT NULL,
      transcript TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      audio_key TEXT,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      review_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS fsrs_cards (
      card_key TEXT PRIMARY KEY,
      vocab_id TEXT NOT NULL,
      mode TEXT NOT NULL,
      stability REAL NOT NULL DEFAULT 0,
      difficulty REAL NOT NULL DEFAULT 5,
      elapsed_days REAL NOT NULL DEFAULT 0,
      scheduled_days REAL NOT NULL DEFAULT 0,
      reps INTEGER NOT NULL DEFAULT 0,
      lapses INTEGER NOT NULL DEFAULT 0,
      state TEXT NOT NULL DEFAULT 'new',
      last_review_at TEXT,
      due_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_fsrs_due ON fsrs_cards(due_at);

    CREATE TABLE IF NOT EXISTS error_notebook (
      id TEXT PRIMARY KEY,
      original_text TEXT NOT NULL,
      category TEXT NOT NULL,
      correction TEXT NOT NULL,
      explanation_vi TEXT NOT NULL,
      context TEXT NOT NULL DEFAULT '',
      skill TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'medium',
      recurrence_count INTEGER NOT NULL DEFAULT 1,
      discovered_at TEXT NOT NULL,
      next_review_at TEXT NOT NULL,
      interval_days REAL NOT NULL DEFAULT 1,
      stability REAL NOT NULL DEFAULT 1,
      difficulty REAL NOT NULL DEFAULT 5,
      resolved INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_error_next_review ON error_notebook(next_review_at);

    CREATE TABLE IF NOT EXISTS mock_attempts (
      id TEXT PRIMARY KEY,
      mock_type TEXT NOT NULL,
      title TEXT NOT NULL,
      reading_band REAL,
      writing_band REAL,
      speaking_band REAL,
      listening_manual_band REAL,
      overall_estimated_band REAL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS listening_scores (
      id TEXT PRIMARY KEY,
      band REAL NOT NULL,
      source_note TEXT NOT NULL DEFAULT '',
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL,
      skill TEXT NOT NULL,
      title TEXT NOT NULL,
      route TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS personal_notes (
      id TEXT PRIMARY KEY,
      item_id TEXT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_usage_log (
      id TEXT PRIMARY KEY,
      mode TEXT NOT NULL,
      model TEXT NOT NULL,
      prompt_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      estimated_cost_usd REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_cache (
      cache_key TEXT PRIMARY KEY,
      response_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS content_fts USING fts5(
      id UNINDEXED,
      skill UNINDEXED,
      topic UNINDEXED,
      difficulty UNINDEXED,
      title,
      body
    );

    CREATE TABLE IF NOT EXISTS speaking_stories (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      story_notes_vi TEXT NOT NULL,
      english_keywords_json TEXT NOT NULL DEFAULT '[]',
      linked_cue_cards_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS smart_review_items (
      id TEXT PRIMARY KEY,
      domain TEXT NOT NULL,
      source_error_id TEXT,
      knowledge_tag TEXT NOT NULL,
      prompt_vi TEXT NOT NULL,
      stimulus_en TEXT NOT NULL,
      accepted_answers_json TEXT NOT NULL DEFAULT '[]',
      explanation_vi TEXT NOT NULL,
      stability REAL NOT NULL DEFAULT 0,
      difficulty REAL NOT NULL DEFAULT 5,
      scheduled_days REAL NOT NULL DEFAULT 0,
      reps INTEGER NOT NULL DEFAULT 0,
      lapses INTEGER NOT NULL DEFAULT 0,
      state TEXT NOT NULL DEFAULT 'new',
      last_review_at TEXT,
      due_at TEXT NOT NULL,
      transfer_passed INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_smart_review_due ON smart_review_items(due_at);

    CREATE TABLE IF NOT EXISTS sentence_lab_attempts (
      id TEXT PRIMARY KEY,
      exercise_id TEXT NOT NULL,
      exercise_type TEXT NOT NULL,
      user_text TEXT NOT NULL,
      passed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vocab_memory_dimensions (
      vocab_id TEXT PRIMARY KEY,
      recognition_hits INTEGER NOT NULL DEFAULT 0,
      active_recall_hits INTEGER NOT NULL DEFAULT 0,
      spelling_hits INTEGER NOT NULL DEFAULT 0,
      collocation_hits INTEGER NOT NULL DEFAULT 0,
      context_hits INTEGER NOT NULL DEFAULT 0,
      sentence_production_hits INTEGER NOT NULL DEFAULT 0,
      applied_usage_hits INTEGER NOT NULL DEFAULT 0,
      distinct_review_days INTEGER NOT NULL DEFAULT 0,
      last_practiced_date TEXT,
      updated_at TEXT NOT NULL
    );
  `);

  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO learner_profile (id, display_name, target_overall_band, daily_minutes, theme, ai_budget_monthly_usd, ai_live_enabled, updated_at)
     VALUES ('default', 'Học viên IELTS', 7.5, 60, 'light', 5.0, 0, ?)`,
  ).run(now);
}

const BACKUP_TABLES = [
  "learner_profile",
  "diagnostic_attempts",
  "study_plans",
  "daily_logs",
  "lesson_progress",
  "writing_drafts",
  "writing_revisions",
  "writing_reviews",
  "reading_attempts",
  "speaking_attempts",
  "fsrs_cards",
  "error_notebook",
  "mock_attempts",
  "listening_scores",
  "bookmarks",
  "personal_notes",
  "speaking_stories",
  "smart_review_items",
  "sentence_lab_attempts",
  "vocab_memory_dimensions",
] as const;

export function exportUserBackup(db: NodeDatabaseSync): BackupBundle {
  const tables = {} as BackupBundle["tables"];
  for (const table of BACKUP_TABLES) {
    tables[table] = db.prepare(`SELECT * FROM ${table}`).all() as Record<string, unknown>[];
  }
  return {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    tables,
  };
}

export function importUserBackup(db: NodeDatabaseSync, rawBundle: unknown): { restoredRows: number } {
  const bundle = BackupBundleSchema.parse(rawBundle);
  let restoredRows = 0;

  db.exec("BEGIN IMMEDIATE;");
  try {
    for (const table of BACKUP_TABLES) {
      db.prepare(`DELETE FROM ${table}`).run();
      const rows = bundle.tables[table];
      for (const row of rows) {
        const cols = Object.keys(row);
        if (cols.length === 0) continue;
        const placeholders = cols.map(() => "?").join(", ");
        const sql = `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${placeholders})`;
        const values = cols.map((c) => {
          const v = row[c];
          if (v === undefined) return null;
          if (typeof v === "boolean") return v ? 1 : 0;
          if (typeof v === "object" && v !== null) return JSON.stringify(v);
          return v as string | number | null;
        });
        db.prepare(sql).run(...values);
        restoredRows++;
      }
    }
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }

  return { restoredRows };
}
