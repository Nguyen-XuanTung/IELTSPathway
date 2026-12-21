/**
 * Kho dữ liệu học tập nằm trong trình duyệt (IndexedDB).
 *
 * Toàn bộ bản ghi được nạp vào bộ nhớ khi mở ứng dụng để giao diện đọc đồng bộ.
 * Mỗi lần ghi chỉ chạm đúng một bản ghi, nên hai thẻ trình duyệt mở cùng lúc
 * không đè mất dữ liệu của nhau.
 */
import { useCallback, useMemo, useSyncExternalStore } from "react";

export type Kind = "pref" | "progress" | "card" | "draft" | "attempt" | "miss" | "note" | "mistake" | "legacy";

export interface StoredRecord<T = unknown> {
  key: string;
  value: T;
  at: number;
}

const DB_NAME = "ielts-pathway";
const STORE = "records";
const LS_PREFIX = "ieltspathway:";

type Backend = "idb" | "local" | "memory";

const cache = new Map<string, StoredRecord>();
const versions = new Map<string, number>();
const listeners = new Set<() => void>();
let backend: Backend = "memory";
let db: IDBDatabase | null = null;
let channel: BroadcastChannel | null = null;
let pending: Promise<unknown> = Promise.resolve();
let writeError: string | null = null;

const kindOf = (key: string) => key.slice(0, key.indexOf(":"));

function touch(key: string): void {
  const k = kindOf(key);
  versions.set(key, (versions.get(key) ?? 0) + 1);
  versions.set(k, (versions.get(k) ?? 0) + 1);
  listeners.forEach((l) => l());
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "key" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("blocked"));
  });
}

export async function initStore(): Promise<void> {
  try {
    db = await openDb();
    const rows = await new Promise<StoredRecord[]>((resolve, reject) => {
      const req = db!.transaction(STORE).objectStore(STORE).getAll();
      req.onsuccess = () => resolve(req.result as StoredRecord[]);
      req.onerror = () => reject(req.error);
    });
    rows.forEach((r) => cache.set(r.key, r));
    backend = "idb";
  } catch {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!;
        if (k.startsWith(LS_PREFIX)) {
          const r = JSON.parse(localStorage.getItem(k)!) as StoredRecord;
          cache.set(r.key, r);
        }
      }
      localStorage.setItem(`${LS_PREFIX}probe`, "1");
      localStorage.removeItem(`${LS_PREFIX}probe`);
      backend = "local";
    } catch {
      backend = "memory";
    }
  }
  if (typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(DB_NAME);
    channel.onmessage = (ev: MessageEvent<{ key: string; record: StoredRecord | null }>) => {
      const { key, record } = ev.data;
      if (record) cache.set(key, record);
      else cache.delete(key);
      touch(key);
    };
  }
}

export const storageBackend = (): Backend => backend;
export const lastWriteError = (): string | null => writeError;

function persist(key: string, record: StoredRecord | null): void {
  channel?.postMessage({ key, record });
  if (backend === "idb" && db) {
    const tx = db.transaction(STORE, "readwrite");
    if (record) tx.objectStore(STORE).put(record);
    else tx.objectStore(STORE).delete(key);
    const done = new Promise<void>((resolve) => {
      tx.oncomplete = () => {
        writeError = null;
        resolve();
      };
      tx.onerror = tx.onabort = () => {
        writeError = tx.error?.name ?? "unknown";
        listeners.forEach((l) => l());
        resolve();
      };
    });
    pending = Promise.all([pending, done]);
  } else if (backend === "local") {
    try {
      if (record) localStorage.setItem(LS_PREFIX + key, JSON.stringify(record));
      else localStorage.removeItem(LS_PREFIX + key);
      writeError = null;
    } catch (err) {
      writeError = err instanceof Error ? err.name : "unknown";
    }
  }
}

/** Đợi mọi lần ghi đang chờ hoàn tất. */
export const flush = (): Promise<unknown> => pending;

export function read<T>(kind: Kind, id: string): T | undefined {
  return cache.get(`${kind}:${id}`)?.value as T | undefined;
}

export function write<T>(kind: Kind, id: string, value: T): void {
  const key = `${kind}:${id}`;
  const record: StoredRecord = { key, value, at: Date.now() };
  cache.set(key, record);
  touch(key);
  persist(key, record);
}

export function patch<T extends object>(kind: Kind, id: string, part: Partial<T>): void {
  write(kind, id, { ...(read<T>(kind, id) ?? {}), ...part } as T);
}

export function remove(kind: Kind, id: string): void {
  const key = `${kind}:${id}`;
  if (!cache.delete(key)) return;
  touch(key);
  persist(key, null);
}

export function list<T>(kind: Kind): { id: string; value: T; at: number }[] {
  const prefix = `${kind}:`;
  const out: { id: string; value: T; at: number }[] = [];
  for (const r of cache.values()) {
    if (r.key.startsWith(prefix)) out.push({ id: r.key.slice(prefix.length), value: r.value as T, at: r.at });
  }
  return out;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useRecord<T>(kind: Kind, id: string): [T | undefined, (v: T) => void] {
  const key = `${kind}:${id}`;
  useSyncExternalStore(subscribe, () => versions.get(key) ?? 0);
  const set = useCallback((v: T) => write(kind, id, v), [kind, id]);
  return [read<T>(kind, id), set];
}

export function useList<T>(kind: Kind): { id: string; value: T; at: number }[] {
  const version = useSyncExternalStore(subscribe, () => versions.get(kind) ?? 0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => list<T>(kind), [kind, version]);
}

export function useWriteError(): string | null {
  return useSyncExternalStore(subscribe, () => writeError);
}

/* ------------------------------- Sao lưu ------------------------------- */

export interface BackupFile {
  app: "ielts-pathway";
  format: 2;
  exportedAt: string;
  records: StoredRecord[];
}

export function exportBackup(): BackupFile {
  return {
    app: "ielts-pathway",
    format: 2,
    exportedAt: new Date().toISOString(),
    records: [...cache.values()].sort((a, b) => a.key.localeCompare(b.key)),
  };
}

const KINDS: Kind[] = ["pref", "progress", "card", "draft", "attempt", "miss", "note", "mistake", "legacy"];

export function isBackupFile(x: unknown): x is BackupFile {
  const b = x as BackupFile;
  return (
    !!b && b.app === "ielts-pathway" && b.format === 2 && Array.isArray(b.records) &&
    b.records.every((r) => r && typeof r.key === "string" && typeof r.at === "number" && KINDS.includes(kindOf(r.key) as Kind))
  );
}

/** Gộp bản sao lưu vào máy. Cùng một bản ghi thì giữ bản được sửa gần nhất. */
export async function importRecords(records: StoredRecord[]): Promise<{ added: number; updated: number; kept: number }> {
  const result = { added: 0, updated: 0, kept: 0 };
  for (const r of records) {
    const cur = cache.get(r.key);
    if (cur && cur.at >= r.at) {
      result.kept++;
      continue;
    }
    if (cur) result.updated++;
    else result.added++;
    cache.set(r.key, r);
    persist(r.key, r);
    touch(r.key);
  }
  await flush();
  return result;
}
