import { useEffect, useState } from "react";

declare const __DATA_VERSION__: string | undefined;
/** Gắn mã phiên bản vào địa chỉ để trình duyệt giữ file lâu mà không bao giờ dùng nhầm bản cũ. */
export const DATA_VERSION = typeof __DATA_VERSION__ === "undefined" ? "" : __DATA_VERSION__;

const memory = new Map<string, Promise<unknown>>();

export class OfflineError extends Error {
  constructor() {
    super("offline");
  }
}

/** Địa chỉ trỏ tới nội dung không tồn tại, khác với mạng chập chờn: thử lại cũng vô ích. */
export class MissingError extends Error {}

/** Tải một file học liệu tĩnh. Kết quả được giữ lại trong phiên, lỗi thì lần sau thử lại. */
export function loadData<T>(path: string): Promise<T> {
  const hit = memory.get(path);
  if (hit) return hit as Promise<T>;
  const p = fetch(`/data/${path}?v=${DATA_VERSION}`)
    .catch(() => {
      throw new OfflineError();
    })
    .then((res) => {
      const type = res.headers.get("content-type") ?? "";
      // Máy chủ tĩnh trả trang index.html cho file không có.
      if (res.status === 404 || (res.ok && type.includes("html"))) throw new MissingError(path);
      if (!res.ok || !type.includes("json")) throw new Error(`Không có dữ liệu: ${path}`);
      return res.json() as Promise<T>;
    });
  memory.set(path, p);
  p.catch(() => memory.delete(path));
  return p;
}

export interface Loaded<T> {
  data: T | null;
  error: Error | null;
  retry: () => void;
}

export function useData<T>(path: string | null): Loaded<T> {
  const [state, setState] = useState<{ path: string | null; data: T | null; error: Error | null }>({ path: null, data: null, error: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!path) return;
    let alive = true;
    loadData<T>(path).then(
      (data) => alive && setState({ path, data, error: null }),
      (error: Error) => alive && setState({ path, data: null, error }),
    );
    return () => {
      alive = false;
    };
  }, [path, attempt]);
  const current = state.path === path ? state : { data: null, error: null };
  return { data: current.data, error: current.error, retry: () => setAttempt((n) => n + 1) };
}
