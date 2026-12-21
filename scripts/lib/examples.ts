/**
 * Câu thật trong học liệu của trang có chứa từ đang học: bài đọc, bài nghe, bài tình huống, ngữ pháp,
 * cụm từ và câu mẫu của từ khác. Mỗi câu có bản dịch và đường dẫn về bài gốc.
 *
 * Mỗi từ lấy tối đa 6 câu, mỗi bài không quá 2 câu, xếp từ ngắn đến dài để độ khó tăng dần.
 * Không tự đặt câu mới: câu nào cũng đã có người đọc lại cùng bài gốc của nó.
 * Ghi ra vocab/ex/<chủ đề>.json và vocab/ex/deep.json, chỉ tải khi mở trang một từ.
 *
 * Từ đơn có ghi từ loại thì chỉ lấy câu dùng đúng từ loại đó, dựa vào content/learn/dict/sent-pos.json
 * do spaCy gắn sẵn (xem scripts/tag-pos.py). Thêm hoặc sửa câu thì chạy lại:
 *   npx tsx scripts/lib/examples.ts sentences <câu.txt>
 *   <python có spaCy> -I scripts/tag-pos.py <câu.txt> content/learn/dict/sent-pos.json
 * Câu chưa được gắn thì vẫn được lấy, build-data báo số câu như vậy.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { findTarget, inflections } from "../../shared/domain/morph.js";
import type { Listening, Passage } from "../../shared/schemas/practice.js";
import { readJson, type Write } from "./io.js";

export interface Found {
  en: string;
  vi: string;
  /** Tên nguồn, ví dụ "Bài đọc: Spacing Out Study Sessions". */
  from: string;
  to: string;
}

const OUT = "public/data";
const read = <T>(f: string) => readJson<T>(`${OUT}/${f}`);
const files = (dir: string, re: RegExp) => (fs.existsSync(`${OUT}/${dir}`) ? fs.readdirSync(`${OUT}/${dir}`).filter((f) => re.test(f)).map((f) => `${dir}/${f}`) : []);
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const tokens = (s: string) => s.toLowerCase().replace(/[’]/g, "'").match(/[a-z][a-z'-]*/g) ?? [];
const MAX = 6;
const PER_SOURCE = 2;

/**
 * Câu đúng chữ mà sai nghĩa, đọc tay rồi loại. Khóa là từ, hoặc mã từ khi hai mục cùng chữ khác nghĩa.
 * Cú pháp ở đầu file content/learn/dict/ex-reject.txt.
 */
const reject = new Map<string, string[]>();
/** Từ có dòng "= đầu câu" thì chỉ nhận những câu đó. */
const only = new Map<string, string[]>();
for (const line of fs.readFileSync("content/learn/dict/ex-reject.txt", "utf8").split("\n")) {
  const m = /^([^#|][^|]*?)\s*\|\s*(=\s*)?(.+?)\s*$/.exec(line);
  if (!m) continue;
  const list = m[2] ? only : reject;
  list.set(m[1]!, [...(list.get(m[1]!) ?? []), m[3]!]);
}
function rejected(w: string, id: string, en: string): boolean {
  const starts = (list: string[] | undefined) => (list ?? []).some((p) => p === "*" || en.startsWith(p));
  const keep = only.get(id) ?? only.get(w);
  return keep ? !starts(keep) : starts(reject.get(id)) || starts(reject.get(w));
}

const TAGS_FILE = "content/learn/dict/sent-pos.json";
const tagsOf: Record<string, string> = fs.existsSync(TAGS_FILE) ? readJson<Record<string, string>>(TAGS_FILE) : {};
const keyOf = (en: string) => createHash("sha1").update(en, "utf8").digest("hex").slice(0, 10);
/** Từ loại cần có ở chỗ từ xuất hiện. A là trợ động từ, cho các từ như "do", "have". */
const WANT: Record<string, string> = { verb: "VA", v: "VA", noun: "N", n: "N", adjective: "J", adj: "J", adverb: "R", adv: "R" };

/** Câu có dùng từ đúng từ loại không. Không biết (câu chưa gắn, cụm nhiều chữ) thì coi là đúng. */
function rightPos(en: string, at: number, word: string, pos: string): boolean | null {
  const want = WANT[pos];
  if (!want || /\s/.test(word.trim())) return true;
  const tags = tagsOf[keyOf(en)];
  if (!tags) return null;
  let k = 0;
  for (const m of en.matchAll(/[A-Za-z][A-Za-z'’-]*/g)) {
    if (m.index + m[0].length > at) break;
    k++;
  }
  const tag = tags[k];
  // Động từ đơn mà theo sau là tiểu từ là một cụm động từ khác: "pitched in" không phải "pitch".
  if (want === "VA" && tags[k + 1] === "P") return false;
  // Tính từ dạng phân từ (motivated, engaging) có khi bị gắn là động từ.
  return !!tag && (want.includes(tag) || (want === "J" && tag === "V" && /(?:ed|ing)$/.test(word)));
}

type Ex = { en: string; vi: string };
type VocabItem = { id: string; w: string; pos: string; ex: Ex[] };
type Deep = { id: string; w: string; pos: string; examples: Ex[] };
type Unit = { id: string; title: string; scene?: Ex[]; phrases?: { en: string; examples: Ex[] }[] };
type Grammar = { id: string; title: string; rules?: { ex?: Ex[] }[] };

/** Gom mọi câu có bản dịch. Câu quá ngắn, quá dài hoặc còn chỗ trống thì bỏ. */
function corpus(topics: string[], deep: Deep[]): Found[] {
  const all: Found[] = [];
  const add = (e: Ex | undefined, from: string, to: string) => {
    if (!e?.en || !e.vi || e.en.includes("__")) return;
    const n = words(e.en);
    if (n >= 5 && n <= 28) all.push({ en: e.en.trim(), vi: e.vi.trim(), from, to });
  };
  for (const f of files("reading", /^rd-\d+\.json$/)) {
    const p = read<Passage & { paras: { sentences: [string, string][] }[] }>(f);
    for (const para of p.paras) for (const [en, vi] of para.sentences ?? []) add({ en, vi }, `Bài đọc: ${p.title}`, `/reading/${p.id}`);
  }
  for (const f of files("listening", /^ls-\d+\.json$/)) {
    const p = read<Listening>(f);
    for (const l of p.lines) add(l, `Bài nghe: ${p.title}`, `/listening/${p.id}`);
  }
  for (const f of files("units", /^(?!index).+\.json$/)) {
    const u = read<Unit>(f);
    for (const l of u.scene ?? []) add(l, `Tình huống: ${u.title}`, `/explore/tinh-huong/${u.id}`);
    for (const ph of u.phrases ?? []) for (const e of ph.examples ?? []) add(e, `Tình huống: ${u.title}`, `/explore/tinh-huong/${u.id}`);
  }
  for (const f of files("grammar", /^gram-\d+\.json$/)) {
    const g = read<Grammar>(f);
    for (const r of g.rules ?? []) for (const e of r.ex ?? []) add(e, `Ngữ pháp: ${g.title}`, `/grammar/${g.id}`);
  }
  // Bài mẫu Writing và câu trả lời mẫu Speaking: mảng "model" gồm từng câu có bản dịch.
  const models = (x: unknown, out: Ex[] = []): Ex[] => {
    if (Array.isArray(x)) x.forEach((y) => models(y, out));
    else if (x && typeof x === "object") {
      for (const [k, v] of Object.entries(x)) {
        if (k === "model" && Array.isArray(v)) out.push(...v.filter((e): e is Ex => typeof e?.en === "string" && typeof e?.vi === "string"));
        else if (typeof v === "object") models(v, out);
      }
    }
    return out;
  };
  for (const f of files("writing", /^(?:pb-)?wt\d?-?.*\.json$/)) {
    const d = read<{ id?: string; title?: string }>(f);
    if (d.id && d.title) for (const e of models(d)) add(e, `Bài mẫu Writing: ${d.title}`, `/writing/${d.id}`);
  }
  for (const f of files("speaking", /^(?:sp|p3-).+\.json$/)) {
    const d = read<{ id?: string; title?: string }>(f);
    if (d.id && d.title) for (const e of models(d)) add(e, `Bài nói mẫu: ${d.title}`, `/speaking/${d.id}`);
  }
  for (const topic of topics) for (const w of read<VocabItem[]>(`vocab/${topic}.json`)) for (const e of w.ex) add(e, `Câu mẫu của "${w.w}"`, `/vocabulary/chu-de/${topic}/${w.id}`);
  for (const w of deep) for (const e of w.examples) add(e, `Câu mẫu của "${w.w}"`, `/vocabulary/${w.id}`);
  const seen = new Set<string>();
  return all.filter((x) => {
    const k = x.en.toLowerCase();
    return seen.has(k) ? false : (seen.add(k), true);
  });
}

/** Chữ đầu có nghĩa của từ hoặc cụm, để tra chỉ mục cho nhanh. "(be) aware of" thành "aware". */
const head = (w: string) => tokens(w.replace(/\([^)]*\)/g, " ")).find((t) => !/^(?:be|a|an|the|to|someone|something|sb|sth|one's)$/.test(t));

function load() {
  const topics = read<{ topic: string }[]>("vocab/index.json").map((t) => t.topic);
  const deep = read<{ id: string }[]>("words/index.json").map((w) => read<Deep>(`words/${w.id}.json`));
  return { topics, deep, lines: corpus(topics, deep) };
}

export function buildExamples(write: Write, problems: string[]): { words: number; withSix: number; none: number; wrongPos: number; untagged: number } {
  const { topics, deep, lines } = load();
  const untagged = lines.filter((l) => !tagsOf[keyOf(l.en)]).length;
  let wrongPos = 0;
  // Chỉ mục: chữ -> các câu có chữ đó. Chỉ chạy findTarget trên những câu này.
  const index = new Map<string, number[]>();
  lines.forEach((l, i) => new Set(tokens(l.en)).forEach((t) => index.set(t, [...(index.get(t) ?? []), i])));

  const pick = (id: string, w: string, pos: string, own: Ex[], self: string): Found[] => {
    const h = head(w);
    if (!h) return [];
    const mine = new Set(own.map((e) => e.en.toLowerCase()));
    const heads = new Set(inflections(h));
    const ids = new Set([...heads].flatMap((f) => index.get(f) ?? []));
    const hits = [...ids].map((i) => lines[i]!).filter((l) => {
      if (l.to === self || mine.has(l.en.toLowerCase())) return false;
      const r = findTarget(l.en, w);
      // findTarget chấp nhận từ nằm trong từ ghép (undergraduate, well-known) để tô đậm; ví dụ thì không lấy.
      if (!r || (r[0] > 0 && /[\p{L}-]/u.test(l.en[r[0] - 1]!)) || /^-\p{L}/u.test(l.en.slice(r[1]))) return false;
      // "warm up to", "make up for", "get away with" là cụm động từ khác, không phải "warm up", "make up", "get away".
      if (/\s/.test(w.trim()) && /\b(?:up|out|away|off|down|over|back|in|on|through|around)$/i.test(w.trim()) && /^\s+(?:to|for|with)\b/i.test(l.en.slice(r[1]))) return false;
      // Chỗ khớp phải có chính chữ đầu: "do up" không được khớp mỗi chữ "up".
      if (!tokens(l.en.slice(r[0], r[1])).some((t) => heads.has(t))) return false;
      // "customer" không phải dạng của danh từ "custom". Đuôi -er, -est chỉ hợp với tính từ và trạng từ.
      if (!/^ad[jv]/.test(pos) && !/(?:er|est)$/i.test(w) && /(?:er|ers|est)$/i.test(l.en.slice(r[0], r[1]))) return false;
      if (rejected(w, id, l.en)) return false;
      if (rightPos(l.en, r[0], w, pos) === false) {
        wrongPos++;
        return false;
      }
      return true;
    });
    hits.sort((a, b) => words(a.en) - words(b.en) || a.en.localeCompare(b.en));
    const out: Found[] = [];
    const per = new Map<string, number>();
    // Lượt đầu mỗi bài một câu cho đa dạng, lượt sau mới lấy câu thứ hai.
    for (const cap of [1, PER_SOURCE]) {
      for (const l of hits) {
        if (out.length >= MAX) break;
        if (out.includes(l) || (per.get(l.to) ?? 0) >= cap) continue;
        out.push(l);
        per.set(l.to, (per.get(l.to) ?? 0) + 1);
      }
    }
    return out.sort((a, b) => words(a.en) - words(b.en));
  };

  let total = 0;
  let withSix = 0;
  let none = 0;
  const count = (n: number) => {
    total++;
    if (n >= MAX) withSix++;
    if (!n) none++;
  };
  for (const topic of topics) {
    const out: Record<string, Found[]> = {};
    for (const w of read<VocabItem[]>(`vocab/${topic}.json`)) {
      const found = pick(w.id, w.w, w.pos, w.ex, `/vocabulary/chu-de/${topic}/${w.id}`);
      count(found.length);
      if (found.length) out[w.id] = found;
    }
    write(`vocab/ex/${topic}.json`, out);
  }
  const deepOut: Record<string, Found[]> = {};
  for (const w of deep) {
    const found = pick(w.id, w.w, w.pos, w.examples, `/vocabulary/${w.id}`);
    count(found.length);
    if (found.length) deepOut[w.id] = found;
  }
  write("vocab/ex/deep.json", deepOut);
  if (!lines.length) problems.push("kho câu ví dụ trống");
  for (const [w, list] of [...reject, ...only]) for (const p of list) if (p !== "*" && !lines.some((l) => l.en.startsWith(p))) problems.push(`ex-reject.txt: "${w} | ${p}" không còn câu nào trong kho`);
  return { words: total, withSix, none, wrongPos, untagged };
}

// Liệt kê mọi câu trong kho, mỗi dòng một câu, để scripts/tag-pos.py gắn từ loại.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href && process.argv[2] === "sentences") {
  const all = load().lines.map((l) => l.en).filter((s) => !/[\r\n]/.test(s));
  fs.writeFileSync(process.argv[3]!, `${all.join("\n")}\n`);
  console.log(`${all.length} câu`);
}
