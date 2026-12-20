/**
 * Đọc content/learn/grammar/*.txt: phần tóm tắt ngắn cho mỗi điểm ngữ pháp.
 *   @id gram-01 | Tiêu đề ngắn | nhóm (chỉ cần với bài mới)
 *   = dùng để làm gì
 *   + công thức :: ví dụ EN | VI
 *   / khác gì cấu trúc gần giống
 *   s> câu nói EN | VI     w> câu viết EN | VI
 *   ! lỗi người Việt hay mắc
 *   v câu đúng | câu sai | vì sao | nghĩa
 *   ? câu hỏi | đúng | sai | sai :: giải thích
 *   ~ VI => EN             * đề tự viết => câu tham khảo
 */
import fs from "node:fs";
import { readDir } from "./learn-parser.js";

type Pair = { en: string; vi: string };
export interface GrammarNote {
  title: string;
  group?: string;
  order: number;
  use: string;
  rules: { form: string; ex: Pair[] }[];
  vs: string[];
  say: Pair[];
  write: Pair[];
  traps: string[];
  pairs: { ok: string; no: string; why: string; vi: string }[];
  quiz: { ask: string; right: string; wrong: string[]; why: string }[];
  drills: Pair[];
  own?: Pair;
}
const pair = (s: string): Pair => {
  const [en = "", vi = ""] = s.split("|").map((x) => x.trim());
  return { en, vi };
};

export function loadGrammarNotes(): Map<string, GrammarNote> {
  const out = new Map<string, GrammarNote>();
  let n: GrammarNote | undefined;
  let order = 0;
  for (const file of readDir("content/learn/grammar")) {
    fs.readFileSync(file, "utf8").split(/\r?\n/).forEach((raw, i) => {
      const line = raw.trim();
      if (!line || line.startsWith("#")) return;
      const fail = (m: string): never => {
        throw new Error(`${file}:${i + 1} ${m}: ${line}`);
      };
      if (line.startsWith("@id ")) {
        const [id = "", title = "", group] = line.slice(4).split("|").map((x) => x.trim());
        if (!id || !title) fail("thiếu mã hoặc tiêu đề");
        if (out.has(id)) fail("trùng mã");
        n = { title, ...(group ? { group } : {}), order: ++order, use: "", rules: [], vs: [], say: [], write: [], traps: [], pairs: [], quiz: [], drills: [] };
        out.set(id, n);
        return;
      }
      if (!n) return fail("chưa có @id");
      const m = /^(s>|w>|[=+/!v?~*])\s+(.+)$/.exec(line);
      if (!m) return fail("dòng lạ");
      const body = m[2]!;
      switch (m[1]) {
        case "=": n.use = body; break;
        case "+": {
          const [form = "", ...ex] = body.split("::").map((x) => x.trim());
          n.rules.push({ form, ex: ex.map(pair) });
          break;
        }
        case "/": n.vs.push(body); break;
        case "s>": n.say.push(pair(body)); break;
        case "w>": n.write.push(pair(body)); break;
        case "!": n.traps.push(body); break;
        case "v": {
          const [ok = "", no = "", why = "", vi = ""] = body.split("|").map((x) => x.trim());
          if (!why) fail("cần câu đúng | câu sai | vì sao | nghĩa");
          n.pairs.push({ ok, no, why, vi });
          break;
        }
        case "?": {
          const [left = "", why = ""] = body.split("::").map((x) => x.trim());
          const [ask = "", right = "", ...wrong] = left.split("|").map((x) => x.trim());
          if (!wrong.length || !why) fail("câu hỏi cần ít nhất một phương án sai và lời giải");
          n.quiz.push({ ask, right, wrong, why });
          break;
        }
        default: {
          const [vi = "", en = ""] = body.split("=>").map((x) => x.trim());
          if (!en) fail("thiếu câu tiếng Anh");
          if (m[1] === "~") n.drills.push({ vi, en });
          else n.own = { vi, en };
        }
      }
    });
  }
  return out;
}
