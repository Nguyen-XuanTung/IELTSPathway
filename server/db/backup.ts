import { BackupBundleSchema, type BackupBundle } from "../../shared/schemas/user.js";
import type { DbAdapter, DbStatement, SqlParam } from "./types.js";

export const BACKUP_TABLES = [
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
  "playbook_user_templates",
  "playbook_template_versions",
  "playbook_item_states",
  "playbook_personal_stories",
  "playbook_practice_attempts",
  "discovery_item_states",
  "discovery_highlights_notes",
  "discovery_collections",
  "discovery_profile",
  "discovery_context_cards",
  "meta",
] as const;

export async function exportUserBackup(db: DbAdapter): Promise<BackupBundle> {
  const tables = {} as BackupBundle["tables"];
  for (const table of BACKUP_TABLES) {
    tables[table] = await db.queryAll<Record<string, unknown>>(`SELECT * FROM ${table}`);
  }
  return {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    tables,
  };
}

const SAFE_COLUMN_NAME = /^[a-z][a-z0-9_]*$/;

export async function importUserBackup(
  db: DbAdapter,
  rawBundle: unknown,
): Promise<{ restoredRows: number }> {
  const bundle = BackupBundleSchema.parse(rawBundle);
  const statements: DbStatement[] = [];
  let restoredRows = 0;

  for (const table of BACKUP_TABLES) {
    if (table !== "meta") {
      statements.push({ sql: `DELETE FROM ${table}` });
    }
    const rows = bundle.tables[table] ?? [];
    for (const row of rows) {
      const cols = Object.keys(row);
      if (cols.length === 0) continue;
      for (const col of cols) {
        if (!SAFE_COLUMN_NAME.test(col)) {
          throw new Error(`Tên cột không hợp lệ trong bản sao lưu: ${col}`);
        }
      }
      const placeholders = cols.map(() => "?").join(", ");
      const verb = table === "meta" ? "INSERT OR REPLACE" : "INSERT";
      const sql = `${verb} INTO ${table} (${cols.join(", ")}) VALUES (${placeholders})`;
      const values: SqlParam[] = cols.map((c) => {
        const v = row[c];
        if (v === undefined || v === null) return null;
        if (typeof v === "boolean") return v ? 1 : 0;
        if (typeof v === "object") return JSON.stringify(v);
        return v as string | number;
      });
      statements.push({ sql, params: values });
      restoredRows++;
    }
  }

  await db.batchExecute(statements);
  return { restoredRows };
}
