/**
 * Danh sách câu cần đọc của từng file âm thanh, theo đúng thứ tự trong file.
 * build-data.ts dùng lại danh sách này để gắn mốc thời gian vào từng câu.
 */
import { createHash } from "node:crypto";
import type { Cue, Line } from "../../shared/schemas/learn.js";
import type { ParsedUnit } from "./learn-parser.js";
import type { WordEntry } from "../../shared/schemas/learn.js";

export interface Segment {
  text: string;
  voice: string;
  /** Khoảng lặng sau câu, tính bằng giây. */
  gap: number;
  speed?: number;
  set: (cue: Cue) => void;
}

export interface AudioPlan {
  /** Đường dẫn trong public/audio, không có đuôi. */
  id: string;
  segments: Segment[];
}

export const NARRATOR_US = "af_heart";
export const NARRATOR_UK = "bf_emma";
const PARTNER = "am_michael";

/** Bỏ phần không đọc được: dấu gạch chéo giữa hai câu, dấu ba chấm, ngoặc chú thích. */
export function speakable(text: string): string {
  return text
    .replace(/\([^)]*\)/g, "")
    .replace(/\s*\/\s*/g, ". ")
    .replace(/\.\s*\./g, ".")
    .replace(/[“”]/g, "")
    .replace(/[‘’]/g, "'")
    .replace(/…/g, "...")
    .replace(/\s+/g, " ")
    .trim();
}

const put = (target: { t?: Cue }) => (cue: Cue) => {
  target.t = cue;
};

/** “Can I sit here?” “Sure.”: hai lượt lời trong một ví dụ, tách ra để dùng hai giọng. */
function turns(line: Line, voice: string, partner: string, gap: number): Segment[] {
  const parts = [...line.en.matchAll(/“([^”]+)”/g)].map((m) => m[1]!);
  if (parts.length < 2 || parts.join("").length + parts.length * 3 < line.en.length - 2) {
    return [{ text: speakable(line.en), voice, gap, set: put(line) }];
  }
  let start = 0;
  return parts.map((text, i) => ({
    text: speakable(text),
    voice: i % 2 === 0 ? voice : partner,
    gap: i === parts.length - 1 ? gap : 0.3,
    set: ([s, e]: Cue) => {
      if (i === 0) start = s;
      line.t = [start, e];
    },
  }));
}

export function unitPlans(u: ParsedUnit): AudioPlan[] {
  const first = Object.values(u.voices)[0] ?? NARRATOR_US;
  const second = Object.values(u.voices)[1] ?? (first.startsWith("af") ? PARTNER : NARRATOR_US);
  const scene: Segment[] = u.scene.map((l) => ({
    text: speakable(l.en),
    voice: l.who ? u.voices[l.who]! : first,
    gap: u.kind === "dialogue" ? 0.45 : 0.55,
    set: put(l),
  }));
  const extra: Segment[] = [
    ...u.phrases.flatMap((p, i) =>
      p.examples.flatMap((e) => turns(e, i % 2 ? second : first, i % 2 ? first : second, 0.7)),
    ),
    ...u.pattern.examples.flatMap((e) => turns(e, first, second, 0.7)),
    ...u.pattern.drills.map((d) => ({ text: speakable(d.en), voice: first, gap: 0.7, set: put(d) })),
    ...u.drills.map((d) => ({ text: speakable(d.en), voice: second, gap: 0.7, set: put(d) })),
    { text: speakable(u.ielts.a), voice: second, gap: 0.3, set: put(u.ielts) },
  ];
  return [
    { id: `u/${u.id}`, segments: scene },
    { id: `u/${u.id}-x`, segments: extra },
  ];
}

/** Từ đổi trọng âm theo từ loại: đọc kèm “to” để nghe ra đúng động từ. */
const STRESS_SHIFT = new Set(["increase", "decrease", "record", "present", "object", "project"]);

export function wordPlan(w: WordEntry): AudioPlan {
  const head = speakable(w.pos === "v" && STRESS_SHIFT.has(w.w) ? `to ${w.w}` : w.w);
  return {
    id: `w/${w.id}`,
    segments: [
      { text: head, voice: NARRATOR_US, gap: 0.5, speed: 0.9, set: (c) => (w.usT = c) },
      { text: head, voice: NARRATOR_UK, gap: 0.6, speed: 0.9, set: (c) => (w.ukT = c) },
      ...w.examples.flatMap((e, i) =>
        turns(e, i % 3 === 2 ? PARTNER : NARRATOR_US, i % 3 === 2 ? NARRATOR_US : PARTNER, 0.8),
      ),
    ],
  };
}

export function planHash(p: AudioPlan): string {
  const key = p.segments.map((s) => `${s.voice}|${s.speed ?? 1}|${s.gap}|${s.text}`).join("\n");
  return createHash("sha1").update(key).digest("hex").slice(0, 12);
}
