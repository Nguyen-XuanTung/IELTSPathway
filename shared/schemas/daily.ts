import type { Cue } from "./learn.js";

/** Những mẩu ngắn đổi theo ngày ở trang chủ và đầu trang mỗi kỹ năng. */
export interface Daily {
  listen: { id: string; title: string; part: number; src: string; t: Cue; en: string; vi: string; wave: string }[];
  read: { id: string; title: string; lead: string; mark: string; say: string; key: "TRUE" | "FALSE"; why: string }[];
  /** ok: câu gốc kèm dấu bút đỏ. "out" là chữ gạch bỏ, "in" là chữ viết thêm. */
  fix: { no: string; ok: [text: string, state: "same" | "in" | "out"][]; why: string; vi: string }[];
  speak: { id: string; title: string; en: string; bullets: string[]; photo?: string; alt?: string }[];
  word: { id: string; topic: string; w: string; uk: string; us: string; vi: string; en: string; exVi: string; photo: string; alt: string; credit: { author: string; license: string; url: string } }[];
}
