/**
 * Độ khó tính từ chính văn bản, không phải band: câu dài và nhiều từ ngoài danh sách thông dụng thì khó hơn.
 * Mức được chia theo vị trí của bài so với các bài khác trong kho.
 */
import fs from "node:fs";

const common = new Set(fs.readFileSync("content/learn/dict/ngsl-rank.txt", "utf8").split(/\r?\n/).filter(Boolean).map((w) => w.toLowerCase()));

/** Đưa từ về dạng gốc gần đúng. Chỉ dùng để đếm nên sai lệch nhỏ không ảnh hưởng thứ hạng. */
export function baseForms(word: string): string[] {
  const w = word.toLowerCase().replace(/[’']s?$/, "");
  const out = [w];
  const cut = (end: RegExp, ...adds: string[]) => { if (end.test(w)) for (const a of adds) out.push(w.replace(end, a)); };
  cut(/ies$/, "y"); cut(/es$/, "", "e"); cut(/s$/, "");
  cut(/ied$/, "y"); cut(/ed$/, "", "e"); cut(/([b-df-hj-np-tv-z])\1ed$/, "$1");
  cut(/ing$/, "", "e"); cut(/([b-df-hj-np-tv-z])\1ing$/, "$1");
  cut(/ily$/, "y"); cut(/ly$/, "", "le"); cut(/er$/, "", "e"); cut(/est$/, "", "e"); cut(/ier$/, "y");
  return out;
}
export const isCommon = (word: string): boolean => baseForms(word).some((x) => common.has(x));

export interface Load {
  /** Số từ trung bình mỗi câu. */
  sentence: number;
  /** Tỉ lệ từ nằm ngoài danh sách 2.800 từ thông dụng, bỏ tên riêng và số. */
  rare: number;
}
export function textLoad(text: string): Load {
  const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => /[a-z]/i.test(s));
  let all = 0;
  let rare = 0;
  for (const s of sentences) {
    (s.match(/[A-Za-z][A-Za-z'’]*/g) ?? []).forEach((w, i) => {
      if (i > 0 && /^[A-Z]/.test(w) && w !== "I") return;
      all++;
      if (w.length > 2 && !isCommon(w)) rare++;
    });
  }
  return { sentence: all / Math.max(1, sentences.length), rare: rare / Math.max(1, all) };
}

/** 1 là phần ba dễ nhất trong kho, 3 là phần ba khó nhất. */
export function rankLevels(scores: number[]): (1 | 2 | 3)[] {
  const sorted = [...scores].sort((a, b) => a - b);
  return scores.map((s) => {
    const at = sorted.indexOf(s) / sorted.length;
    return at < 1 / 3 ? 1 : at < 2 / 3 ? 2 : 3;
  });
}
/** Cộng các số đo khác đơn vị: đổi mỗi số đo về độ lệch so với trung bình. */
export function blend(rows: number[][]): number[] {
  const cols = rows[0]?.length ?? 0;
  const stat = Array.from({ length: cols }, (_, c) => {
    const v = rows.map((r) => r[c]!);
    const mean = v.reduce((a, b) => a + b, 0) / v.length;
    return { mean, sd: Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length) || 1 };
  });
  return rows.map((r) => r.reduce((a, x, c) => a + (x - stat[c]!.mean) / stat[c]!.sd, 0));
}

/** Đếm số bài có chứa một từ hoặc cụm, nhận cả dạng số nhiều, quá khứ, thêm -ing. */
export function makeCounter(texts: string[]): (term: string) => number {
  const bags = texts.map((t) => new Set((t.match(/[A-Za-z][A-Za-z'’-]*/g) ?? []).flatMap(baseForms)));
  const flat = texts.map((t) => ` ${t.toLowerCase().replace(/[^a-z'’-]+/g, " ")} `);
  return (term) => {
    const w = term.toLowerCase().trim();
    return /[\s-]/.test(w) ? flat.filter((t) => t.includes(` ${w}`)).length : bags.filter((b) => b.has(w)).length;
  };
}
/** 1: mọi chữ đều nằm trong 2.800 từ thông dụng. 2: ngoài danh sách nhưng gặp trong ít nhất hai bài đọc của trang. 3: còn lại. */
export const wordLevel = (term: string, seen: number): 1 | 2 | 3 => (term.split(/[\s-]+/).every(isCommon) ? 1 : seen >= 2 ? 2 : 3);
