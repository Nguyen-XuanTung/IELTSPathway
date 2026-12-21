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
 * Hình minh họa (mỗi hình mở bằng một dòng có "::", các dòng sau thêm chi tiết):
 *   % time :: câu ví dụ EN | VI     % now 78     % at 30 had left | b | x3     % span 20 60 was cooking | a | open
 *   % scale :: chú thích | đầu trái | đầu phải      % step must | nghĩa
 *   % nest :: chú thích      % box in | dùng cho gì | ví dụ   (hộp đầu là hộp ngoài cùng)
 */
import fs from "node:fs";
import type { GrammarFig } from "../../shared/schemas/learn.js";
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
  figs: GrammarFig[];
}
const pair = (s: string): Pair => {
  const [en = "", vi = ""] = s.split("|").map((x) => x.trim());
  return { en, vi };
};

const cells = (s: string) => s.split("|").map((x) => x.trim());
const pos = (s: string | undefined, fail: (m: string) => never) => {
  const v = Number(s);
  return Number.isFinite(v) && v >= 0 && v <= 100 ? v : fail("vị trí phải từ 0 đến 100");
};

/** Một dòng "%": mở hình mới hoặc thêm chi tiết cho hình đang mở. */
function figure(n: GrammarNote, body: string, fail: (m: string) => never): void {
  const open = /^(time|scale|nest)\s*::\s*(.+)$/.exec(body);
  if (open) {
    const [a = "", b = "", c = ""] = cells(open[2]!);
    if (open[1] === "time") n.figs.push({ kind: "time", en: a, vi: b || fail("trục thời gian cần câu ví dụ EN | VI"), marks: [], spans: [] });
    else if (open[1] === "scale") n.figs.push({ kind: "scale", caption: a, left: b, right: c || fail("thang cần chú thích | đầu trái | đầu phải"), steps: [] });
    else n.figs.push({ kind: "nest", caption: a, boxes: [] });
    return;
  }
  const fig = n.figs.at(-1) ?? fail("chưa mở hình nào");
  const [head = "", ...rest] = cells(body);
  const word = /^(\S+)\s*(.*)$/.exec(head) ?? fail("dòng hình lạ");
  const [cmd, args] = [word[1]!, word[2]!];
  if (fig.kind === "time") {
    const tone = rest.find((x) => x === "a" || x === "b") as "a" | "b" | undefined;
    if (cmd === "now") fig.now = pos(args, fail);
    else if (cmd === "at") {
      const m = /^(\S+)\s+(.+)$/.exec(args) ?? fail("at cần vị trí và nhãn");
      const times = Number(rest.find((x) => /^x\d$/.test(x))?.slice(1) ?? 1);
      fig.marks.push({ at: pos(m[1], fail), en: m[2]!, ...(tone ? { tone } : {}), ...(times > 1 ? { times } : {}) });
    } else if (cmd === "span") {
      const m = /^(\S+)\s+(\S+)\s+(.+)$/.exec(args) ?? fail("span cần hai vị trí và nhãn");
      fig.spans.push({ from: pos(m[1], fail), to: pos(m[2], fail), en: m[3]!, ...(tone ? { tone } : {}), ...(rest.includes("open") ? { open: true } : {}) });
    } else fail("trục thời gian chỉ có now, at, span");
  } else if (fig.kind === "scale") {
    if (cmd !== "step" || !rest[0]) fail("thang cần dòng: step từ | nghĩa");
    fig.steps.push({ en: args, vi: rest[0]! });
  } else {
    if (cmd !== "box" || rest.length < 2) fail("khung cần dòng: box từ | dùng cho gì | ví dụ");
    fig.boxes.push({ en: args, vi: rest[0]!, ex: rest[1]! });
  }
}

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
        n = { title, ...(group ? { group } : {}), order: ++order, use: "", rules: [], vs: [], say: [], write: [], traps: [], pairs: [], quiz: [], drills: [], figs: [] };
        out.set(id, n);
        return;
      }
      if (!n) return fail("chưa có @id");
      if (line.startsWith("% ")) {
        figure(n, line.slice(2).trim(), fail);
        return;
      }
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
