/**
 * Trình phát dùng chung cho cả ứng dụng: một thẻ <audio>, phát cả file hoặc từng câu theo mốc giây.
 * File được tải trọn vào bộ nhớ trước khi phát, nên tua chính xác và dùng được khi mất mạng
 * nếu service worker đã giữ file đó.
 */
import { useSyncExternalStore } from "react";
import type { Cue } from "@shared/schemas/learn";
import { getPrefs } from "./prefs";

export interface PlayerState {
  src: string | null;
  /** Nhãn của đoạn đang phát, để nút tương ứng biết mình đang chạy. */
  tag: string | null;
  status: "idle" | "loading" | "playing" | "waiting" | "paused" | "error";
  time: number;
  duration: number;
  /** Thứ tự đoạn đang phát trong một chuỗi. */
  index: number;
}

const IDLE: PlayerState = { src: null, tag: null, status: "idle", time: 0, duration: 0, index: 0 };
let state: PlayerState = IDLE;
const listeners = new Set<() => void>();
const blobs = new Map<string, Promise<string>>();
let el: HTMLAudioElement | null = null;
let raf = 0;
let waitTimer = 0;
let run = 0;
/** Có trình duyệt không phát được âm thanh lấy từ bộ nhớ. Gặp một lần thì từ đó phát thẳng từ địa chỉ file. */
let direct = false;

const set = (p: Partial<PlayerState>) => {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
};

function audio(): HTMLAudioElement {
  if (!el) {
    el = new Audio();
    el.preservesPitch = true;
  }
  return el;
}

export function preload(src: string): Promise<string> {
  let p = blobs.get(src);
  if (!p) {
    p = fetch(src).then(async (r) => {
      if (!r.ok || !(r.headers.get("content-type") ?? "").startsWith("audio")) throw new Error("missing audio");
      return URL.createObjectURL(await r.blob());
    });
    blobs.set(src, p);
    p.catch(() => blobs.delete(src));
    if (blobs.size > 40) {
      const [oldest, url] = blobs.entries().next().value!;
      if (oldest !== state.src) {
        blobs.delete(oldest);
        url.then(URL.revokeObjectURL, () => undefined);
      }
    }
  }
  return p;
}

/** iPhone chỉ cho phát tiếng sau một cú chạm. Gọi khi người học bấm bắt đầu, để sau đó đồng hồ tự phát được. */
export function unlock(): void {
  const a = audio();
  a.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
  a.play().catch(() => undefined);
}

export function stop(): void {
  run++;
  cancelAnimationFrame(raf);
  clearTimeout(waitTimer);
  el?.pause();
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  if (state.status !== "idle") set(IDLE);
}

function playCue(src: string, blob: string, cue: Cue | null, id: number, rate: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const a = audio();
    const file = new URL(src, location.href).href;
    const url = direct ? file : blob;
    const begin = () => {
      a.playbackRate = rate;
      if (cue) a.currentTime = Math.max(0, cue[0] - 0.04);
      a.play().then(() => {
        if (id !== run) return;
        set({ status: "playing", duration: a.duration });
        const tick = () => {
          if (id !== run) return;
          if (a.ended || (cue && a.currentTime >= cue[1] + 0.08)) {
            a.pause();
            resolve();
            return;
          }
          if (Math.abs(a.currentTime - state.time) > 0.08) set({ time: a.currentTime });
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      }, reject);
    };
    if (a.src !== url) {
      a.src = url;
      a.onloadedmetadata = begin;
      a.onerror = () => {
        if (id !== run || a.src !== blob) return reject(new Error("decode"));
        direct = true;
        a.src = file;
        a.load();
      };
      a.load();
    } else begin();
  });
}

export interface PlayOptions {
  tag?: string;
  rate?: number;
  /** Hệ số khoảng nghỉ sau mỗi câu để người học nói theo. 0 là phát liền. */
  echo?: number;
  from?: number;
}

/** Phát lần lượt các đoạn. cues rỗng nghĩa là phát cả file. */
export async function play(src: string, cues: Cue[] = [], opts: PlayOptions = {}): Promise<void> {
  stop();
  const id = run;
  const rate = opts.rate ?? getPrefs().rate;
  set({ ...IDLE, src, tag: opts.tag ?? src, status: "loading", index: opts.from ?? 0 });
  try {
    const url = await preload(src);
    if (id !== run) return;
    if (cues.length === 0) await playCue(src, url, null, id, rate);
    else {
      for (let i = opts.from ?? 0; i < cues.length; i++) {
        if (id !== run) return;
        set({ index: i });
        await playCue(src, url, cues[i]!, id, rate);
        if (id !== run) return;
        const gap = opts.echo ? ((cues[i]![1] - cues[i]![0]) / rate) * opts.echo + 0.6 : 0.35;
        if (i < cues.length - 1 || opts.echo) {
          set({ status: opts.echo ? "waiting" : "playing" });
          await new Promise<void>((r) => {
            waitTimer = window.setTimeout(r, gap * 1000);
          });
        }
      }
    }
    if (id === run) set(IDLE);
  } catch {
    if (id === run) set({ ...IDLE, src, tag: opts.tag ?? src, status: "error" });
  }
}

export function pause(): void {
  if (state.status !== "playing") return;
  run++;
  cancelAnimationFrame(raf);
  el?.pause();
  set({ status: "paused" });
}

/** Nghe liền từ một mốc giây tới hết file. */
export async function playFrom(src: string, time: number, tag?: string): Promise<void> {
  await play(src, [[time, Number.MAX_SAFE_INTEGER]], { tag });
}

export function setRate(rate: number): void {
  if (el) el.playbackRate = rate;
}

export function usePlayer(): PlayerState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/** Giọng máy của thiết bị, chỉ dùng khi câu đó chưa có file âm thanh. */
export function speakWithDevice(text: string, tag: string, voice?: "uk" | "us"): void {
  stop();
  if (typeof speechSynthesis === "undefined") return;
  const id = run;
  const { accent, rate } = getPrefs();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = (voice ?? accent) === "uk" ? "en-GB" : "en-US";
  u.rate = rate * 0.95;
  u.onend = u.onerror = () => {
    if (id === run) set(IDLE);
  };
  set({ ...IDLE, tag, status: "playing" });
  speechSynthesis.speak(u);
}

/**
 * Đọc lần lượt nhiều câu bằng giọng thiết bị, cho từ chưa có âm thanh thu sẵn.
 * echo > 0 là chế độ nhại: sau mỗi câu ngừng một quãng bằng echo lần thời gian đọc câu đó để người học nói theo.
 */
export function speakAll(texts: string[], tag: string, echo = 0): void {
  stop();
  if (typeof speechSynthesis === "undefined" || !texts.length) return;
  const id = run;
  const { accent, rate } = getPrefs();
  let i = 0;
  const next = () => {
    if (id !== run) return;
    if (i >= texts.length) {
      set(IDLE);
      return;
    }
    set({ ...IDLE, tag, status: "playing", index: i });
    const u = new SpeechSynthesisUtterance(texts[i++]!);
    u.lang = accent === "uk" ? "en-GB" : "en-US";
    u.rate = rate * 0.95;
    const began = Date.now();
    u.onend = () => {
      if (id !== run) return;
      if (echo) set({ status: "waiting" });
      waitTimer = window.setTimeout(next, echo ? (Date.now() - began) * echo + 600 : 350);
    };
    u.onerror = () => {
      if (id === run) set({ ...IDLE, tag, status: "error" });
    };
    speechSynthesis.speak(u);
  };
  next();
}
