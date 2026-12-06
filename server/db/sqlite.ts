import { createAppDatabase } from "./adapter.js";
import type { DbAdapter } from "./types.js";
export { exportUserBackup, importUserBackup } from "./backup.js";

export type AppDatabase = DbAdapter;

export interface MigrationSpec {
  version: number;
  name: string;
  statements: string[];
}

export const MIGRATIONS: MigrationSpec[] = [
  {
    version: 1,
    name: "001_core_user_tables",
    statements: [
      `CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS learner_profile (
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
      )`,
      `CREATE TABLE IF NOT EXISTS diagnostic_attempts (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        result_json TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS study_plans (
        id TEXT PRIMARY KEY,
        plan_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS daily_logs (
        date TEXT PRIMARY KEY,
        minutes_studied INTEGER NOT NULL DEFAULT 0,
        tasks_completed_json TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS lesson_progress (
        lesson_id TEXT PRIMARY KEY,
        skill TEXT NOT NULL,
        current_step INTEGER NOT NULL DEFAULT 1,
        completed INTEGER NOT NULL DEFAULT 0,
        mastery_score REAL NOT NULL DEFAULT 0,
        attempts INTEGER NOT NULL DEFAULT 0,
        last_practiced_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS writing_drafts (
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
      )`,
      `CREATE TABLE IF NOT EXISTS writing_revisions (
        id TEXT PRIMARY KEY,
        draft_id TEXT NOT NULL,
        task_id TEXT NOT NULL,
        version_number INTEGER NOT NULL,
        text_snapshot TEXT NOT NULL,
        word_count INTEGER NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS writing_reviews (
        id TEXT PRIMARY KEY,
        draft_id TEXT NOT NULL,
        task_id TEXT NOT NULL,
        source TEXT NOT NULL,
        estimated_band REAL NOT NULL,
        review_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS reading_attempts (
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
      )`,
      `CREATE TABLE IF NOT EXISTS speaking_attempts (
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
      )`,
      `CREATE TABLE IF NOT EXISTS fsrs_cards (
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
      )`,
      `CREATE INDEX IF NOT EXISTS idx_fsrs_due ON fsrs_cards(due_at)`,
      `CREATE TABLE IF NOT EXISTS error_notebook (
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
      )`,
      `CREATE INDEX IF NOT EXISTS idx_error_next_review ON error_notebook(next_review_at)`,
      `CREATE TABLE IF NOT EXISTS mock_attempts (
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
      )`,
      `CREATE TABLE IF NOT EXISTS listening_scores (
        id TEXT PRIMARY KEY,
        band REAL NOT NULL,
        source_note TEXT NOT NULL DEFAULT '',
        recorded_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS bookmarks (
        id TEXT PRIMARY KEY,
        item_id TEXT NOT NULL,
        skill TEXT NOT NULL,
        title TEXT NOT NULL,
        route TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS personal_notes (
        id TEXT PRIMARY KEY,
        item_id TEXT,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS ai_usage_log (
        id TEXT PRIMARY KEY,
        mode TEXT NOT NULL,
        model TEXT NOT NULL,
        prompt_tokens INTEGER NOT NULL DEFAULT 0,
        output_tokens INTEGER NOT NULL DEFAULT 0,
        estimated_cost_usd REAL NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS ai_cache (
        cache_key TEXT PRIMARY KEY,
        response_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS speaking_stories (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        title TEXT NOT NULL,
        story_notes_vi TEXT NOT NULL,
        english_keywords_json TEXT NOT NULL DEFAULT '[]',
        linked_cue_cards_json TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS smart_review_items (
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
      )`,
      `CREATE INDEX IF NOT EXISTS idx_smart_review_due ON smart_review_items(due_at)`,
      `CREATE TABLE IF NOT EXISTS sentence_lab_attempts (
        id TEXT PRIMARY KEY,
        exercise_id TEXT NOT NULL,
        exercise_type TEXT NOT NULL,
        user_text TEXT NOT NULL,
        passed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS vocab_memory_dimensions (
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
      )`,
    ],
  },
  {
    version: 2,
    name: "002_auth_sessions",
    statements: [
      `CREATE TABLE IF NOT EXISTS auth_sessions (
        token_hash TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        csrf_token TEXT NOT NULL,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        last_seen_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires ON auth_sessions(expires_at)`,
    ],
  },
  {
    version: 3,
    name: "003_auth_rate_limits",
    statements: [
      `CREATE TABLE IF NOT EXISTS auth_rate_limits (
        ip TEXT PRIMARY KEY,
        failures_json TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL
      )`,
    ],
  },
  {
    version: 4,
    name: "004_personal_playbook",
    statements: [
      `CREATE TABLE IF NOT EXISTS playbook_user_templates (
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
      )`,
      `CREATE INDEX IF NOT EXISTS idx_playbook_user_tpl_skill ON playbook_user_templates(skill, group_key, role_tag)`,
      `CREATE TABLE IF NOT EXISTS playbook_template_versions (
        id TEXT PRIMARY KEY,
        user_template_id TEXT NOT NULL,
        version_number INTEGER NOT NULL,
        snapshot_json TEXT NOT NULL,
        change_note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_playbook_tpl_ver ON playbook_template_versions(user_template_id, version_number DESC)`,
      `CREATE TABLE IF NOT EXISTS playbook_item_states (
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
      )`,
      `CREATE INDEX IF NOT EXISTS idx_playbook_state_status ON playbook_item_states(item_type, status)`,
      `CREATE INDEX IF NOT EXISTS idx_playbook_state_role ON playbook_item_states(skill, group_key, role_tag)`,
      `CREATE INDEX IF NOT EXISTS idx_playbook_state_due ON playbook_item_states(due_at)`,
      `CREATE TABLE IF NOT EXISTS playbook_personal_stories (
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
      )`,
      `CREATE INDEX IF NOT EXISTS idx_playbook_stories_cat ON playbook_personal_stories(category, updated_at DESC)`,
      `CREATE TABLE IF NOT EXISTS playbook_practice_attempts (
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
      )`,
      `CREATE INDEX IF NOT EXISTS idx_playbook_attempts_target ON playbook_practice_attempts(target_type, target_id, created_at DESC)`,
    ],
  },
  {
    version: 5,
    name: "005_english_discovery",
    statements: [
      `CREATE TABLE IF NOT EXISTS discovery_item_states (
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
      )`,
      `CREATE INDEX IF NOT EXISTS idx_discovery_states_status ON discovery_item_states(consume_status, updated_at DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_discovery_states_saved ON discovery_item_states(saved, updated_at DESC)`,
      `CREATE TABLE IF NOT EXISTS discovery_highlights_notes (
        id TEXT PRIMARY KEY,
        item_key TEXT NOT NULL,
        level TEXT NOT NULL DEFAULT 'developing',
        quote_text TEXT NOT NULL,
        note_text TEXT NOT NULL DEFAULT '',
        color_tag TEXT NOT NULL DEFAULT 'amber',
        paragraph_idx INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_discovery_notes_item ON discovery_highlights_notes(item_key, created_at DESC)`,
      `CREATE TABLE IF NOT EXISTS discovery_collections (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        item_keys_json TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS discovery_profile (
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
      )`,
      `CREATE TABLE IF NOT EXISTS discovery_context_cards (
        card_id TEXT PRIMARY KEY,
        phrase_en TEXT NOT NULL,
        original_sentence_en TEXT NOT NULL,
        simple_en TEXT NOT NULL DEFAULT '',
        meaning_vi TEXT NOT NULL,
        collocations_json TEXT NOT NULL DEFAULT '[]',
        source_item_key TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      )`,
    ],
  },
];

export async function openAppDatabase(dbPath?: string): Promise<DbAdapter> {
  const db = await createAppDatabase({ dbPath });
  await runMigrations(db);
  return db;
}

export async function runMigrations(db: DbAdapter): Promise<{ appliedVersions: number[] }> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    )
  `);

  const appliedRows = await db.queryAll<{ version: number }>(
    "SELECT version FROM schema_migrations ORDER BY version ASC",
  );
  const appliedSet = new Set(appliedRows.map((r) => Number(r.version)));
  const appliedVersions: number[] = [];

  for (const mig of MIGRATIONS) {
    if (appliedSet.has(mig.version)) {
      continue;
    }
    for (const stmt of mig.statements) {
      await db.execute(stmt);
    }
    await db.execute(
      "INSERT OR IGNORE INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)",
      [mig.version, mig.name, new Date().toISOString()],
    );
    appliedVersions.push(mig.version);
  }

  const now = new Date().toISOString();
  await db.execute(
    `INSERT OR IGNORE INTO learner_profile (id, display_name, target_overall_band, daily_minutes, theme, ai_budget_monthly_usd, ai_live_enabled, updated_at)
     VALUES ('default', 'Học viên IELTS', 7.5, 60, 'light', 5.0, 0, ?)`,
    [now],
  );

  return { appliedVersions };
}
