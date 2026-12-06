/**
 * Browser IndexedDB offline store for saved English Discovery stories,
 * articles, and SVG visuals so learners can read offline on mobile
 * without caching the entire multi-thousand catalog.
 */
const DB_NAME = "ielts-discovery-offline";
const STORE_NAME = "items";

export interface OfflineSavedDiscoveryItem {
  itemKey: string;
  kind: "story" | "serial" | "discover_world" | "what_if";
  title: string;
  savedAt: string;
  payload: unknown;
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Trình duyệt không hỗ trợ lưu ngoại tuyến IndexedDB."));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "itemKey" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveDiscoveryItemOffline(
  record: OfflineSavedDiscoveryItem,
): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function loadOfflineDiscoveryItem(
  itemKey: string,
): Promise<OfflineSavedDiscoveryItem | null> {
  if (typeof indexedDB === "undefined") return null;
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(itemKey);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as OfflineSavedDiscoveryItem | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function listOfflineDiscoveryItems(): Promise<OfflineSavedDiscoveryItem[]> {
  if (typeof indexedDB === "undefined") return [];
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      db.close();
      resolve((req.result as OfflineSavedDiscoveryItem[]) ?? []);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function removeOfflineDiscoveryItem(itemKey: string): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(itemKey);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
