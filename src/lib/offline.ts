import { DATA_VERSION, loadData } from "./data";

/**
 * Tải sẵn học liệu để học khi mất mạng. Service worker đọc chung kho này.
 * Danh sách file do scripts/build-data.ts sinh ra, kèm dung lượng.
 */
export type PackId = "core" | "listening" | "reading" | "writing" | "speaking" | "vocab" | "explore";
export const OFFLINE_PACKS: { id: PackId; name: string; about: string }[] = [
  { id: "core", name: "Từ điển, từ thông dụng và ngữ pháp", about: "Tra nghĩa ở mọi trang, học từ và ngữ pháp" },
  { id: "listening", name: "Listening", about: "Bài nghe kèm âm thanh, cả phần nghe tình huống" },
  { id: "reading", name: "Reading", about: "Toàn bộ bài đọc và đề" },
  { id: "writing", name: "Writing", about: "Đề, gợi ý, bài tham khảo, cách diễn đạt" },
  { id: "speaking", name: "Speaking", about: "Câu hỏi, câu trả lời, nhại câu" },
  { id: "vocab", name: "Từ vựng theo chủ đề và cụm từ", about: "2.500 từ và 1.600 cụm từ" },
  { id: "explore", name: "Truyện và bài đọc khám phá", about: "Không gồm video" },
];

type Manifest = Record<PackId, [url: string, bytes: number][]>;
const cacheName = (id: PackId) => `pack-${id}`;
const manifest = () => loadData<Manifest>("offline.json");
const full = (url: string) => (url.includes("?") ? url : `${url}?v=${DATA_VERSION}`);
const keyOf = (r: Request) => r.url.slice(location.origin.length);

export async function saveOffline(id: PackId, onProgress: (done: number, total: number) => void): Promise<void> {
  const files = (await manifest())[id].map(([u]) => full(u));
  const cache = await caches.open(cacheName(id));
  const have = new Set((await cache.keys()).map(keyOf));
  const todo = files.filter((u) => !have.has(u));
  let done = files.length - todo.length;
  onProgress(done, files.length);
  let at = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (at < todo.length) {
        const url = todo[at++]!;
        const res = await fetch(url);
        if (!res.ok) throw new Error(url);
        await cache.put(url, res);
        onProgress(++done, files.length);
      }
    }),
  );
  // Dọn file của phiên bản học liệu trước.
  const wanted = new Set(files);
  for (const r of await cache.keys()) if (!wanted.has(keyOf(r))) await cache.delete(r);
  await navigator.storage?.persist?.();
}

export const removeOffline = (id: PackId): Promise<boolean> => caches.delete(cacheName(id));

/** Chỉ tính là đã tải khi đủ mọi file của phiên bản hiện tại. Có kho mà thiếu file thì trả về 0: cần cập nhật. */
export async function offlineSize(): Promise<Partial<Record<PackId, number>>> {
  const out: Partial<Record<PackId, number>> = {};
  const all = await manifest().catch(() => null);
  if (!all) return out;
  for (const { id } of OFFLINE_PACKS) {
    if (!(await caches.has(cacheName(id)))) continue;
    const have = new Set((await (await caches.open(cacheName(id))).keys()).map(keyOf));
    out[id] = all[id].length && all[id].every(([u]) => have.has(full(u))) ? all[id].reduce((a, [, b]) => a + b, 0) : 0;
  }
  return out;
}

export async function packBytes(): Promise<Partial<Record<PackId, number>>> {
  const all = await manifest().catch(() => null);
  return all ? Object.fromEntries(Object.entries(all).map(([id, files]) => [id, files.reduce((a, [, b]) => a + b, 0)])) : {};
}
