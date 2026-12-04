import type { D1Database } from "@cloudflare/workers-types";
import type { DbAdapter, DbExecutor, DbStatement, SqlParam } from "./types.js";

function normalizeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = typeof v === "bigint" ? Number(v) : v;
  }
  return out;
}

class D1TxExecutor implements DbExecutor {
  constructor(private db: D1Database) {}

  async queryAll<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T[]> {
    const res = await this.db
      .prepare(sql)
      .bind(...params.map((p) => (p === undefined ? null : p)))
      .all<Record<string, unknown>>();
    return res.results.map((r) => normalizeRow(r) as T);
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T | undefined> {
    const row = await this.db
      .prepare(sql)
      .bind(...params.map((p) => (p === undefined ? null : p)))
      .first<Record<string, unknown>>();
    return row ? (normalizeRow(row) as T) : undefined;
  }

  async execute(sql: string, params: SqlParam[] = []): Promise<{ rowsAffected: number }> {
    const res = await this.db
      .prepare(sql)
      .bind(...params.map((p) => (p === undefined ? null : p)))
      .run();
    return { rowsAffected: Number(res.meta?.changes ?? 0) };
  }
}

export class D1CloudAdapter implements DbAdapter {
  readonly mode = "cloudflare_d1" as const;
  private exec: D1TxExecutor;

  constructor(private db: D1Database) {
    this.exec = new D1TxExecutor(db);
  }

  async queryAll<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T[]> {
    return this.exec.queryAll<T>(sql, params);
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []): Promise<T | undefined> {
    return this.exec.queryOne<T>(sql, params);
  }

  async execute(sql: string, params: SqlParam[] = []): Promise<{ rowsAffected: number }> {
    return this.exec.execute(sql, params);
  }

  async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
    // D1 disallows manual BEGIN/COMMIT; sequential queries run via D1 binding
    return fn(this.exec);
  }

  async batchExecute(statements: DbStatement[]): Promise<void> {
    if (statements.length === 0) return;
    const chunkSize = 500;
    for (let i = 0; i < statements.length; i += chunkSize) {
      const slice = statements.slice(i, i + chunkSize);
      const prepared = slice.map((s) =>
        this.db.prepare(s.sql).bind(...(s.params ?? []).map((p) => (p === undefined ? null : p))),
      );
      await this.db.batch(prepared);
    }
  }

  async healthCheck(): Promise<boolean> {
    const row = await this.queryOne<{ ok: number }>("SELECT 1 AS ok");
    return Number(row?.ok ?? 0) === 1;
  }

  async close(): Promise<void> {
    // Managed by Cloudflare Workers runtime
  }
}
