import { createRequire } from "node:module";
import type { DatabaseSync as NodeDatabaseSync, SQLInputValue } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { createClient, type Client, type InValue, type ResultSet, type Transaction } from "@libsql/client";

const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");

export type SqlParam = string | number | null;
export type DbMode = "local_sqlite" | "turso_cloud";

export interface DbExecutor {
  queryAll<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T | undefined>;
  execute(sql: string, params?: SqlParam[]): Promise<{ rowsAffected: number }>;
}

export interface DbAdapter extends DbExecutor {
  readonly mode: DbMode;
  transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  healthCheck(): Promise<boolean>;
  close(): Promise<void>;
}

function normalizeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = typeof v === "bigint" ? Number(v) : v;
  }
  return out;
}

function normalizeResultRows<T>(res: ResultSet): T[] {
  return res.rows.map((row) => normalizeRow(row as unknown as Record<string, unknown>) as T);
}

function toLibsqlArgs(params: SqlParam[]): InValue[] {
  return params.map((p) => (p === undefined ? null : p));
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

  async healthCheck(): Promise<boolean> {
    const row = await this.queryOne<{ ok: number }>("SELECT 1 AS ok");
    return Number(row?.ok ?? 0) === 1;
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

class LibsqlTxExecutor implements DbExecutor {
  constructor(private tx: Transaction) {}

  async queryAll<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T[]> {
    const res = await this.tx.execute({ sql, args: toLibsqlArgs(params) });
    return normalizeResultRows<T>(res);
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T | undefined> {
    const res = await this.tx.execute({ sql, args: toLibsqlArgs(params) });
    const row = res.rows[0];
    return row ? (normalizeRow(row as unknown as Record<string, unknown>) as T) : undefined;
  }

  async execute(sql: string, params: SqlParam[] = []): Promise<{ rowsAffected: number }> {
    const res = await this.tx.execute({ sql, args: toLibsqlArgs(params) });
    return { rowsAffected: Number(res.rowsAffected ?? 0) };
  }
}

export class TursoCloudAdapter implements DbAdapter {
  readonly mode: DbMode = "turso_cloud";
  private client: Client;

  constructor(opts: { url: string; authToken?: string }) {
    this.client = createClient({
      url: opts.url,
      authToken: opts.authToken,
    });
  }

  async queryAll<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T[]> {
    const res = await this.client.execute({ sql, args: toLibsqlArgs(params) });
    return normalizeResultRows<T>(res);
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T | undefined> {
    const res = await this.client.execute({ sql, args: toLibsqlArgs(params) });
    const row = res.rows[0];
    return row ? (normalizeRow(row as unknown as Record<string, unknown>) as T) : undefined;
  }

  async execute(sql: string, params: SqlParam[] = []): Promise<{ rowsAffected: number }> {
    const res = await this.client.execute({ sql, args: toLibsqlArgs(params) });
    return { rowsAffected: Number(res.rowsAffected ?? 0) };
  }

  async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
    const tx = await this.client.transaction("write");
    try {
      await tx.execute("PRAGMA foreign_keys = ON;");
      const result = await fn(new LibsqlTxExecutor(tx));
      await tx.commit();
      return result;
    } catch (err) {
      try {
        await tx.rollback();
      } catch {
        // ignore rollback error if transaction already closed
      }
      throw err;
    } finally {
      tx.close();
    }
  }

  async healthCheck(): Promise<boolean> {
    const row = await this.queryOne<{ ok: number }>("SELECT 1 AS ok");
    return Number(row?.ok ?? 0) === 1;
  }

  async close(): Promise<void> {
    this.client.close();
  }
}

export function resolveDbMode(
  opts?: { dbPath?: string; mode?: "local" | "turso" },
  env: Record<string, string | undefined> = process.env,
): "local" | "turso" {
  if (opts?.mode) return opts.mode;
  if (env.DB_MODE === "turso") return "turso";
  if (env.DB_MODE === "local") return "local";
  if (env.RENDER === "true") return "turso";
  if (env.NODE_ENV === "production" && !opts?.dbPath) return "turso";
  return "local";
}

export async function createAppDatabase(opts?: {
  dbPath?: string;
  mode?: "local" | "turso";
  tursoUrl?: string;
  tursoAuthToken?: string;
  env?: Record<string, string | undefined>;
}): Promise<DbAdapter> {
  const env = opts?.env ?? process.env;
  const targetMode = resolveDbMode(opts, env);

  if (targetMode === "turso") {
    const url = (opts?.tursoUrl ?? env.TURSO_DATABASE_URL ?? "").trim();
    const authToken = (opts?.tursoAuthToken ?? env.TURSO_AUTH_TOKEN ?? "").trim() || undefined;

    if (!url) {
      throw new Error(
        "Cloud database TURSO_DATABASE_URL chưa được cấu hình. Không fallback sang SQLite tạm thời.",
      );
    }

    const isRemoteUrl = url.startsWith("libsql://") || url.startsWith("https://") || url.startsWith("http://");
    if (isRemoteUrl && !authToken) {
      throw new Error(
        "Cloud database TURSO_AUTH_TOKEN chưa được cấu hình cho Turso remote URL. Không fallback sang SQLite tạm thời.",
      );
    }

    const adapter = new TursoCloudAdapter({ url, authToken });
    try {
      const ok = await adapter.healthCheck();
      if (!ok) {
        throw new Error("Kiểm tra kết nối Turso thất bại.");
      }
      await adapter.execute("PRAGMA foreign_keys = ON;");
    } catch (err) {
      await adapter.close().catch(() => undefined);
      throw new Error(
        `Không thể kết nối cloud database Turso: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    return adapter;
  }

  return new LocalSqliteAdapter(opts?.dbPath ?? env.IELTS_DB_PATH);
}

/**
 * Ephemeral in-memory FTS5 SQLite index for immutable curriculum search.
 * Rebuilt from content JSON files on startup so zero seed writes go to cloud user DB.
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
