import { createRequire } from "node:module";
import type { DatabaseSync as NodeDatabaseSync, SQLInputValue } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import type { DbAdapter, DbExecutor, DbMode, DbStatement, SqlParam } from "./types.js";

export type { DbAdapter, DbExecutor, DbMode, DbStatement, SqlParam } from "./types.js";

const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");

function normalizeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = typeof v === "bigint" ? Number(v) : v;
  }
  return out;
}

function toNodeSqliteArgs(params: SqlParam[]): SQLInputValue[] {
  return params.map((p) => (p === undefined ? null : p));
}

export class LocalSqliteAdapter implements DbAdapter {
  readonly mode: DbMode = "local_sqlite";
  private db: NodeDatabaseSync;
  private txDepth = 0;

  constructor(dbPath?: string) {
    const resolved = path.resolve(dbPath ?? process.env.IELTS_DB_PATH ?? "data/ielts-pathway.db");
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    this.db = new DatabaseSync(resolved);
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA foreign_keys = ON;");
  }

  get rawSyncDb(): NodeDatabaseSync {
    return this.db;
  }

  async queryAll<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T[]> {
    const rows = this.db.prepare(sql).all(...toNodeSqliteArgs(params)) as Record<string, unknown>[];
    return rows.map((r) => normalizeRow(r) as T);
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T | undefined> {
    const row = this.db.prepare(sql).get(...toNodeSqliteArgs(params)) as
      | Record<string, unknown>
      | undefined;
    return row ? (normalizeRow(row) as T) : undefined;
  }

  async execute(sql: string, params: SqlParam[] = []): Promise<{ rowsAffected: number }> {
    const res = this.db.prepare(sql).run(...toNodeSqliteArgs(params));
    return { rowsAffected: Number(res.changes ?? 0) };
  }

  async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
    if (this.txDepth > 0) {
      return fn(this);
    }
    this.txDepth++;
    this.db.exec("BEGIN IMMEDIATE;");
    try {
      const result = await fn(this);
      this.db.exec("COMMIT;");
      return result;
    } catch (err) {
      try {
        this.db.exec("ROLLBACK;");
      } catch {
        // ignore rollback error when already closed/aborted
      }
      throw err;
    } finally {
      this.txDepth--;
    }
  }

  async batchExecute(statements: DbStatement[]): Promise<void> {
    if (statements.length === 0) return;
    await this.transaction(async (tx) => {
      for (const s of statements) {
        await tx.execute(s.sql, s.params ?? []);
      }
    });
  }

  async healthCheck(): Promise<boolean> {
    const row = await this.queryOne<{ ok: number }>("SELECT 1 AS ok");
    return Number(row?.ok ?? 0) === 1;
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

export async function createAppDatabase(opts?: {
  dbPath?: string;
  env?: Record<string, string | undefined>;
}): Promise<DbAdapter> {
  const env = opts?.env ?? process.env;
  return new LocalSqliteAdapter(opts?.dbPath ?? env.IELTS_DB_PATH);
}

/**
 * Ephemeral in-memory FTS5 SQLite index for immutable curriculum search in local Node mode.
 */
export function createEphemeralContentFtsDb(): NodeDatabaseSync {
  const ftsDb = new DatabaseSync(":memory:");
  ftsDb.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS content_fts USING fts5(
      id UNINDEXED,
      skill UNINDEXED,
      topic UNINDEXED,
      difficulty UNINDEXED,
      title,
      body
    );
  `);
  return ftsDb;
}
