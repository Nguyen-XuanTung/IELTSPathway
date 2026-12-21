/*
 * Service worker của IELTSPathway.
 * Các hằng số dưới đây được điền lúc build (xem vite.config.ts).
 * - Vỏ ứng dụng: lưu trọn bộ của đúng một bản build, nên mở được khi mất mạng mà không lẫn bản cũ với bản mới.
 * - Học liệu /data, âm thanh, ảnh: đã mở thì giữ lại. Mỗi file có mã phiên bản trong địa chỉ.
 * - Các gói người học tự tải nằm trong kho "pack-…" do src/lib/offline.ts ghi.
 */
const BUILD = "__BUILD__";
const DATA = "__DATA__";
const ASSETS = ["__ASSETS__"];
const SHELL = `shell-${BUILD}`;
const DATA_CACHE = `data-${DATA}`;
const MEDIA = "media-v1";
const MEDIA_LIMIT = 80;
/** Địa chỉ file đã có mã phiên bản nên không cần so header Vary, vốn làm thẻ script crossorigin trượt khỏi kho. */
const ANY = { ignoreVary: true };

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(["/", "/theme.js", "/manifest.webmanifest", "/icons/icon.svg", "/icons/icon-192.png", ...ASSETS])));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== DATA_CACHE && k !== MEDIA && !k.startsWith("pack-")).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const within = (ms, p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("chậm")), ms))]);

async function trim(cache) {
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MEDIA_LIMIT))) await cache.delete(k);
}

/** Đã có thì dùng luôn. Chưa có thì tải và giữ lại. Mất mạng thì chấp nhận bản cũ hơn của cùng file. */
async function keep(event, name) {
  const { request } = event;
  const hit = await caches.match(request, ANY);
  if (hit) return hit;
  try {
    const res = await fetch(request);
    if (res.ok && res.status === 200) {
      const copy = res.clone();
      event.waitUntil(caches.open(name).then((c) => c.put(request, copy).then(() => (name === MEDIA ? trim(c) : undefined))).catch(() => undefined));
    }
    return res;
  } catch (e) {
    const old = await caches.match(request, { ...ANY, ignoreSearch: true });
    if (old) return old;
    throw e;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    event.respondWith(within(4000, fetch(request)).then((r) => (r.ok ? r : Promise.reject(r))).catch(async () => (await (await caches.open(SHELL)).match("/", ANY)) ?? fetch(request)));
    return;
  }
  if (url.pathname.startsWith("/data/")) event.respondWith(keep(event, DATA_CACHE));
  else if (url.pathname.startsWith("/audio/") || url.pathname.startsWith("/photos/")) event.respondWith(keep(event, MEDIA));
  else event.respondWith(caches.match(request, ANY).then((hit) => hit ?? fetch(request)));
});
