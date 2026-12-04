export type SqlParam = string | number | null;
export type DbMode = "local_sqlite" | "cloudflare_d1";

export interface DbStatement {
  sql: string;
  params?: SqlParam[];
}

export interface DbExecutor {
  queryAll<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T | undefined>;
  execute(sql: string, params?: SqlParam[]): Promise<{ rowsAffected: number }>;
}

export interface DbAdapter extends DbExecutor {
  readonly mode: DbMode;
  transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  batchExecute(statements: DbStatement[]): Promise<void>;
  healthCheck(): Promise<boolean>;
  close(): Promise<void>;
}
