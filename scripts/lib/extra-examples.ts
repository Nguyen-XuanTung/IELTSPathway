/**
 * Câu ví dụ soạn thêm cho từ theo chủ đề còn ít câu, ở content/learn/vocab-ex/*.txt.
 *
 *   # chú thích
 *   @ voc-0012 assess
 *   Teachers assess our speaking in pairs. | Giáo viên đánh giá phần nói của tụi mình theo cặp.
 *
 * Dòng "@ mã từ" mở một khối, mỗi dòng sau là "câu tiếng Anh | bản dịch".
 * Câu đi từ ngắn và đời thường đến dài hơn. Từ đang học phải có trong câu.
 */
import fs from "node:fs";
import { findTarget, inflections } from "../../shared/domain/morph.js";

const DIR = "content/learn/vocab-ex";

export interface Extra {
  word: string;
  ex: { en: string; vi: string }[];
}

export function readExtraExamples(problems: string[]): Map<string, Extra> {
  const out = new Map<string, Extra>();
  if (!fs.existsSync(DIR)) return out;
  for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith(".txt")).sort()) {
    let cur: Extra | null = null;
    fs.readFileSync(`${DIR}/${file}`, "utf8").split(/\r?\n/).forEach((raw, i) => {
      const line = raw.trim();
      const at = `${file}:${i + 1}`;
      if (!line || line.startsWith("#")) return;
      const head = /^@\s+(voc-\d+)\s+(.+)$/.exec(line);
      if (head) {
        if (out.has(head[1]!)) problems.push(`${at}: ${head[1]} đã có khối khác`);
        cur = { word: head[2]!.trim(), ex: [] };
        out.set(head[1]!, cur);
        return;
      }
      const [en, vi, more] = line.split("|").map((s) => s.trim());
      if (!cur) problems.push(`${at}: câu nằm ngoài khối @`);
      else if (!en || !vi || more !== undefined) problems.push(`${at}: cần đúng dạng "câu | bản dịch"`);
      else cur.ex.push({ en, vi });
    });
  }
  return out;
}

/** Cụm động từ tách được ("put it down") thì findTarget không thấy, nên cho phép chen tối đa hai chữ. */
export function hasWord(en: string, word: string): boolean {
  if (findTarget(en, word)) return true;
  const parts = word.replace(/\([^)]*\)/g, " ").toLowerCase().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return false;
  const [verb, ...rest] = parts;
  const forms = inflections(verb!).join("|");
  return new RegExp(`\\b(?:${forms})\\s+(?:[\\w']+\\s+){0,2}${rest.join("\\s+")}\\b`, "i").test(en);
}
