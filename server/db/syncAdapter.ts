import type { BackupBundle } from "../../shared/schemas/user.js";
import type { DbMode } from "./types.js";

export interface SyncStatus {
  mode: DbMode;
  persistentCloud: boolean;
  configured: boolean;
  localOnlyItems: string[];
  cloudSyncedItems: string[];
  lastSyncedAt: string | null;
}

export interface SyncAdapter {
  getStatus(dbMode?: DbMode): SyncStatus;
  pushBackup(bundle: BackupBundle): Promise<{ synced: boolean; message: string }>;
  pullBackup(): Promise<BackupBundle | null>;
}

const LOCAL_ONLY_ITEMS = [
  "Ban thu am giong noi luu trong IndexedDB tren tung trinh duyet/thiet bi.",
  "Ban nhap tam thoi phong su co trong localStorage khi mat mang.",
];

const CLOUD_SYNCED_ITEMS = [
  "Ho so hoc vien, muc tieu overall, gio hoc moi ngay va diem Listening nhap tay.",
  "Ket qua kiem tra dau vao, lo trinh 24 tuan va danh dau nhiem vu hang ngay.",
  "Nhan xet Writing, tat ca phien ban bai viet (first draft va revisions).",
  "Ket qua Reading, lich su thi thu Mock va diem thu hoach Reading doc lap.",
  "Transcript Speaking, ghi chu Speaking Studio va kho cau chuyen ca nhan.",
  "Trang thai the FSRS, 7 chieu ghi nho tu vung, So loi sai va Smart Review.",
  "Ghi chu ca nhan, Muc da luu va nhat ky hoan thanh bai hoc Grammar.",
];

export class AppSyncStatusAdapter implements SyncAdapter {
  getStatus(dbMode: DbMode = "local_sqlite"): SyncStatus {
    const persistentCloud = dbMode === "cloudflare_d1";
    return {
      mode: dbMode,
      persistentCloud,
      configured: persistentCloud,
      localOnlyItems: LOCAL_ONLY_ITEMS,
      cloudSyncedItems: CLOUD_SYNCED_ITEMS,
      lastSyncedAt: null,
    };
  }

  async pushBackup(): Promise<{ synced: boolean; message: string }> {
    return {
      synced: false,
      message: "Dữ liệu học tập đã được ghi trực tiếp vào cơ sở dữ liệu cấu hình hiện tại.",
    };
  }

  async pullBackup(): Promise<BackupBundle | null> {
    return null;
  }
}
