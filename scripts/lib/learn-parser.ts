/**
 * Đọc học liệu soạn tay trong content/learn. Định dạng văn bản gọn để người soạn
 * đọc và sửa được trực tiếp; mỗi ký hiệu đầu dòng là một loại nội dung.
 */
import fs from "node:fs";
import path from "node:path";
import type {
  Check, Drill, IeltsLink, Level, Line, Pattern, Phrase, Unit, WordEntry,
} from "../../shared/schemas/learn.js";

export class ParseError extends Error {
  constructor(file: string, line: number, message: string) {
    super(`${path.basename(file)}:${line} ${message}`);
  }
}

export function seededHash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return h >>> 0;
}

/** Xáo trộn ổn định theo id: cùng dữ liệu luôn cho cùng thứ tự, vị trí đáp án trải đều. */
export function placeOptions(id: string, correct: string, wrong: string[]): { options: string[]; answer: number } {
  const rest = [...wrong].sort((a, b) => seededHash(id + a) - seededHash(id + b));
  const answer = seededHash(id) % (wrong.length + 1);
  rest.splice(answer, 0, correct);
  return { options: rest, answer };
}

function splitPair(raw: string, sep: string, file: string, no: number): [string, string] {
  const i = raw.indexOf(sep);
  if (i < 0) throw new ParseError(file, no, `thiếu "${sep.trim()}": ${raw.slice(0, 60)}`);
  return [raw.slice(0, i).trim(), raw.slice(i + sep.length).trim()];
}

const line2 = (raw: string, file: string, no: number): Line => {
  const [en, vi] = splitPair(raw, " | ", file, no);
  return { en, vi };
};
const drill = (raw: string, file: string, no: number): Drill => {
  const [vi, en] = splitPair(raw, " => ", file, no);
  return { vi, en };
};

export interface ParsedUnit extends Unit {
  voices: Record<string, string>;
}

/** Đọc nhóm câu hỏi Q / + / - / = dùng chung cho bài học, bài nghe và bài đọc. */
export function createCheckReader(idPrefix: string, file: string) {
  const checks: Check[] = [];
  let cur: { q: string; ok: string; bad: string[] } | null = null;
  return {
    checks,
    feed(tag: string, body: string, no: number) {
      if (tag === "Q") cur = { q: body, ok: "", bad: [] };
      else if (!cur) throw new ParseError(file, no, "đáp án đứng trước câu hỏi");
      else if (tag === "+") cur.ok = body;
      else if (tag === "-") cur.bad.push(body);
      else if (tag === "=") {
        const m = /^(\d+)?\s*(.+)$/.exec(body)!;
        if (!cur.ok || cur.bad.length < 2) throw new ParseError(file, no, `câu hỏi thiếu đáp án: ${cur.q}`);
        const { options, answer } = placeOptions(`${idPrefix}:${checks.length}:${cur.q}`, cur.ok, cur.bad);
        checks.push({ q: cur.q, options, answer, why: m[2]!, ...(m[1] ? { line: Number(m[1]) - 1 } : {}) });
        cur = null;
      }
    },
  };
}

export function parseUnits(file: string): ParsedUnit[] {
  const units: ParsedUnit[] = [];
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
  let u: ParsedUnit | null = null;
  let section = "";
  let reader: ReturnType<typeof createCheckReader> | null = null;
  let phrase: Phrase | null = null;

  lines.forEach((raw, idx) => {
    const no = idx + 1;
    const l = raw.trim();
    if (!l) return;
    if (l === "@end") {
      if (!u) throw new ParseError(file, no, "@end thừa");
      u.checks = reader?.checks ?? [];
      units.push(u);
      u = null;
      section = "";
      return;
    }
    if (l.startsWith("@")) {
      const [, key, value] = /^@(\w+)\s+(.+)$/.exec(l) ?? [];
      if (!key || !value) throw new ParseError(file, no, `dòng @ không hợp lệ: ${l}`);
      if (key === "id") {
        u = {
          id: value, title: "", en: "", theme: "", level: "A2", goal: "", kind: "dialogue", dur: 0,
          setting: "", scene: [], checks: [], phrases: [],
          pattern: { title: "", note: "", examples: [], drills: [] } satisfies Pattern,
          drills: [], yourTurn: { task: "", starters: [] },
          ielts: { part: "", q: "", a: "", note: "" } satisfies IeltsLink,
          voices: {},
        };
        reader = createCheckReader(value, file);
        phrase = null;
        return;
      }
      if (!u) throw new ParseError(file, no, "thiếu @id");
      if (key === "voices") {
        for (const pair of value.split(/\s+/)) {
          const [name, voice] = pair.split("=");
          u.voices[name!.replace(/_/g, " ")] = voice!;
        }
      } else if (key === "level") u.level = value as Level;
      else (u as unknown as Record<string, string>)[key] = value;
      return;
    }
    if (!u) throw new ParseError(file, no, `nội dung ngoài bài: ${l.slice(0, 40)}`);
    if (l.startsWith("--- ")) {
      const [name, ...rest] = l.slice(4).split(" ");
      section = name!;
      const arg = rest.join(" ");
      if (section === "scene") u.kind = arg as Unit["kind"];
      if (section === "pattern") u.pattern.title = arg;
      if (section === "ielts") u.ielts.part = arg;
      return;
    }
    const tag = l[0]!;
    const body = l.slice(1).trim();
    switch (section) {
      case "scene": {
        const m = /^([\p{L}][\p{L} .']{0,24}):\s+(.+)$/u.exec(l);
        const who = m?.[1];
        if (who && who in u.voices) u.scene.push({ who, ...line2(m![2]!, file, no) });
        else if (u.kind === "dialogue") throw new ParseError(file, no, `không rõ người nói: ${l.slice(0, 40)}`);
        else u.scene.push(line2(l, file, no));
        break;
      }
      case "check":
        reader!.feed(tag, body, no);
        break;
      case "phrases":
        if (tag === "*") {
          const p = line2(body, file, no);
          phrase = { id: `${u.id}~${u.phrases.length + 1}`, en: p.en, vi: p.vi, note: "", examples: [] };
          u.phrases.push(phrase);
        } else if (!phrase) throw new ParseError(file, no, "thiếu dòng *");
        else if (tag === ":") phrase.note = body;
        else if (tag === ">") phrase.examples.push(line2(body, file, no));
        else if (tag === "!") phrase.pitfall = body;
        else throw new ParseError(file, no, `ký hiệu lạ: ${l}`);
        break;
      case "pattern":
        if (tag === ":") u.pattern.note = body;
        else if (tag === ">") u.pattern.examples.push(line2(body, file, no));
        else if (tag === "?") u.pattern.drills.push(drill(body, file, no));
        else throw new ParseError(file, no, `ký hiệu lạ: ${l}`);
        break;
      case "try":
        if (tag !== "?") throw new ParseError(file, no, `ký hiệu lạ: ${l}`);
        u.drills.push(drill(body, file, no));
        break;
      case "yourturn":
        if (tag === ":") u.yourTurn.task = body;
        else if (tag === "~") u.yourTurn.starters.push(body);
        else throw new ParseError(file, no, `ký hiệu lạ: ${l}`);
        break;
      case "ielts":
        if (tag === "Q") u.ielts.q = body;
        else if (tag === "A") u.ielts.a = body;
        else if (tag === ":") u.ielts.note = body;
        else throw new ParseError(file, no, `ký hiệu lạ: ${l}`);
        break;
      default:
        throw new ParseError(file, no, `chưa mở phần nào: ${l.slice(0, 40)}`);
    }
  });
  if (u) throw new ParseError(file, lines.length, "thiếu @end");
  return units;
}

export function slugify(w: string): string {
  return w.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Từ vựng: "= từ | loại | cấp | nghĩa", rồi : ^ # > >i >n & ~ ! ? */
export function parseWords(file: string): WordEntry[] {
  const topic = path.basename(file, ".txt").replace(/^\d+-/, "");
  const out: WordEntry[] = [];
  let w: WordEntry | null = null;
  fs.readFileSync(file, "utf8").split(/\r?\n/).forEach((raw, idx) => {
    const no = idx + 1;
    const l = raw.trim();
    if (!l || l.startsWith("//")) return;
    const tag = l[0]!;
    const body = l.slice(1).trim();
    if (tag === "=") {
      const [word, pos, level, vi] = body.split("|").map((s) => s.trim());
      if (!vi) throw new ParseError(file, no, `đầu mục thiếu cột: ${l}`);
      w = {
        id: slugify(word!), w: word!, pos: pos!, level: level as Level, vi, topic,
        us: "", uk: "", note: "", collocations: [], examples: [], family: [], near: [],
      };
      out.push(w);
      return;
    }
    if (!w) throw new ParseError(file, no, "thiếu dòng =");
    if (tag === ":") w.note = body;
    else if (tag === "^") w.form = body;
    else if (tag === "#") w.collocations.push(line2(body, file, no));
    else if (tag === ">") {
      const m = /^([in])\s+(?=\S)/.exec(l.slice(1));
      const tagged = m && l[1] !== " ";
      const ex = line2(tagged ? l.slice(3).trim() : body, file, no);
      w.examples.push(tagged ? { ...ex, tag: m![1] === "i" ? "ielts" : "noi" } : ex);
    } else if (tag === "&") w.family.push(line2(body, file, no));
    else if (tag === "~") w.near.push(line2(body, file, no));
    else if (tag === "!") w.pitfall = w.pitfall ? `${w.pitfall} ${body}` : body;
    else if (tag === "?") w.prompt = drill(body, file, no);
    else throw new ParseError(file, no, `ký hiệu lạ: ${l}`);
  });
  return out;
}

export function readDir(dir: string): string[] {
  return fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => f.endsWith(".txt")).sort().map((f) => path.join(dir, f))
    : [];
}
