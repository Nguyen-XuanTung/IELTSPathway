import type { BackupBundle } from "../../shared/schemas/user.js";

/**
 * Optional cloud sync interface.
 * Default mode is strictly local-first (LocalOnlySyncAdapter).
 * If SUPABASE_URL and SUPABASE_ANON_KEY are later provided, an external sync
 * implementation can plug into this contract without altering local SQLite flow.
 */
export interface SyncStatus {
  mode: "local_only" | "supabase_configured";
  configured: boolean;
  lastSyncedAt: string | null;
}

export interface SyncAdapter {
  getStatus(): SyncStatus;
  pushBackup(bundle: BackupBundle): Promise<{ synced: boolean; message: string }>;
  pullBackup(): Promise<BackupBundle | null>;
}

export class LocalOnlySyncAdapter implements SyncAdapter {
  getStatus(): SyncStatus {
    const hasSupabase = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);
    return {
      mode: hasSupabase ? "supabase_configured" : "local_only",
      configured: hasSupabase,
      lastSyncedAt: null,
    };
  }

  async pushBackup(): Promise<{ synced: boolean; message: string }> {
    return {
      synced: false,
      message: "Đang chạy ở chế độ local-first. Dữ liệu được lưu bền vững trong SQLite trên máy.",
    };
  }

  async pullBackup(): Promise<BackupBundle | null> {
    return null;
  }
}
