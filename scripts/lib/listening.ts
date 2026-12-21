/**
 * Đọc bài nghe soạn tay trong content/learn/listening/*.txt.
 *
 *   @id ls-01            mỗi bài một @id, kết thúc bằng @end
 *   --- script           Tên: [3] câu tiếng Anh | bản dịch      [3] = đáp án câu 3 nằm ở câu này
 *                        dấu có thể đứng giữa câu, ngay trước chỗ nói ra đáp án
 *   --- questions <dạng> | <giới hạn từ> | <tiêu đề>      thêm "map:<tên>" nếu có bản đồ
 *   > Tiêu đề nhỏ        đứng trên các câu sau nó
 *   1. Surname: ____ = Hartley / Hartly :: giải thích       bảng: "1. Hàng | nội dung ____ = …"
 *   ~ chữ trong câu hỏi <-> chữ nghe được
 *   ! chỗ dễ nhầm
 *   + đúng / - sai       cho câu trắc nghiệm, rồi "= :: giải thích"
 *   * A lựa chọn         cho dạng nối và bản đồ
 *   --- signals          cụm nghe được | tác dụng
 */
import { blend, rankLevels, textLoad } from "./difficulty.js";
import fs from "node:fs";
import type { AudioRef, Cue } from "../../shared/schemas/learn.js";
import type { Listening, Question, QuestionGroup, QType, TestSummary } from "../../shared/schemas/practice.js";
import { limitText, QTYPES } from "../../shared/domain/qtypes.js";
import { speakable, type AudioPlan } from "./audio-plan.js";
import { ParseError, readDir, seededHash } from "./learn-parser.js";
import { readJson, type Write } from "./io.js";

export interface ParsedListening extends Listening {
  voices: Record<string, string>;
}
const DIR = "content/learn/listening";

const INTRO: Partial<Record<QType, [en: string, vi: string]>> = {
  form_completion: ["Complete the form below.", "Điền vào biểu mẫu."],
  note_completion: ["Complete the notes below.", "Điền vào ghi chú."],
  table_completion: ["Complete the table below.", "Điền vào bảng."],
  flow_chart_completion: ["Complete the flow chart below.", "Điền vào sơ đồ quy trình."],
  summary_completion: ["Complete the summary below.", "Điền vào đoạn tóm tắt."],
  sentence_completion: ["Complete the sentences below.", "Hoàn thành các câu."],
  short_answer: ["Answer the questions below.", "Trả lời các câu hỏi."],
  multiple_choice: ["Choose the correct letter, A, B or C.", "Chọn đáp án đúng."],
  matching: ["Choose your answers from the box.", "Chọn đáp án trong danh sách, mỗi chữ dùng nhiều nhất một lần."],
  map_labelling: ["Label the map. Choose the correct letter for each place.", "Nghe chỉ đường và chọn vị trí của từng nơi."],
};

export function parseListening(file: string): ParsedListening[] {
  const out: ParsedListening[] = [];
  let u: ParsedListening | null = null;
  let section = "";
  let g: QuestionGroup | null = null;
  let q: Question | null = null;
  let bad: string[] = [];
  let good = "";
  let heading = "";
  let where = new Map<number, number>();
  const lineOf = (n: number, fail: (m: string) => never): number => where.get(n) ?? fail(`chưa đánh dấu [${n}] trong lời thoại`);
  fs.readFileSync(file, "utf8").split(/\r?\n/).forEach((raw, idx) => {
    const no = idx + 1;
    const l = raw.trim();
    if (!l || l.startsWith("#")) return;
    const fail = (m: string): never => {
      throw new ParseError(file, no, `${m}: ${l.slice(0, 70)}`);
    };
    if (l === "@end") {
      if (!u) return fail("@end thừa");
      u.types = [...new Set(u.groups.map((x) => x.type))];
      u.n = u.groups.reduce((a, x) => a + x.qs.length, 0);
      out.push(u);
      u = null;
      section = "";
      return;
    }
    const at = /^@([a-z]+)\s+(.+)$/.exec(l);
    if (at && section !== "signals") {
      const [, key, value] = at as unknown as [string, string, string];
      if (key === "id") where = new Map();
      if (key === "id") u = { id: value, title: "", en: "", section: 1, topic: "", level: 2, dur: 0, types: [], n: 0, setting: "", lines: [], groups: [], signals: [], voices: {} };
      else if (!u) fail("thiếu @id");
      else if (key === "voices") for (const p of value.split(",")) { const [a, b] = p.split("=").map((x) => x.trim()); u.voices[a!] = b!; }
      else if (key === "section") u.section = Number(value) as 1 | 2 | 3 | 4;
      else if (["title", "en", "topic", "setting"].includes(key)) (u as unknown as Record<string, string>)[key] = value;
      else fail("khóa lạ");
      return;
    }
    if (!u) return fail("nội dung đứng ngoài bài");
    const cur: ParsedListening = u;
    const head = /^---\s+(\w+)\s*(.*)$/.exec(l);
    if (head) {
      section = head[1]!;
      if (section === "questions") {
        const [type, limit, title, extra] = head[2]!.split("|").map((x) => x.trim());
        if (!type || !(type in QTYPES)) fail("dạng câu hỏi lạ");
        const t = type as QType;
        const n = Number(limit) || 0;
        const [en, vi] = INTRO[t] ?? ["", ""];
        heading = "";
        g = {
          type: t, en: n ? `${en} Write ${limitText(n)}${n === 1 ? "" : " AND/OR A NUMBER"} for each answer.` : en,
          viNote: n ? `${vi} Mỗi chỗ điền ${n === 1 ? "đúng một từ" : `tối đa ${n} từ, hoặc số`}.` : vi, qs: [],
          ...(n ? { limit: n } : {}), ...(title ? { title } : {}), ...(extra?.startsWith("map:") ? { map: extra.slice(4) } : {}),
        };
        if (n === 1) g.en = g.en.replace("ONE WORD ONLY", "ONE WORD AND/OR A NUMBER");
        if (n === 1) g.viNote = `${vi} Mỗi chỗ điền một từ, hoặc một số.`;
        cur.groups.push(g);
        q = null;
      }
      return;
    }
    if (section === "script") {
      const m = /^([^:|]{1,24}):\s+(.+?)\s+\|\s+(.+)$/.exec(l);
      if (!m) return fail("câu thoại cần dạng Tên: EN | VI");
      const en = m[2]!.replace(/\[([\d,]+)\]\s*/g, (_, ns: string) => {
        for (const n of ns.split(",")) {
          if (where.has(Number(n))) fail(`dấu [${n}] lặp lại`);
          where.set(Number(n), cur.lines.length);
        }
        return "";
      }).trim();
      if (/[[\]]/.test(en)) fail("ngoặc vuông lạ trong lời thoại");
      if (!cur.voices[m[1]!]) fail("chưa khai báo giọng");
      cur.lines.push({ who: m[1]!, en, vi: m[3]! });
      return;
    }
    if (section === "signals") {
      const m = /^(.+?)\s+\|\s+(.+)$/.exec(l);
      if (!m) return fail("từ nối cần dạng cụm | tác dụng");
      const line = cur.lines.findIndex((x) => x.en.toLowerCase().includes(m[1]!.toLowerCase()));
      if (line < 0) fail("cụm không có trong lời thoại");
      cur.signals.push({ line, en: m[1]!, vi: m[2]! });
      return;
    }
    if (!g) return fail("ngoài phần câu hỏi");
    const group: QuestionGroup = g;
    if (l.startsWith("> ")) {
      heading = l.slice(2);
      return;
    }
    if (l.startsWith("* ")) {
      const m = /^\*\s+(\S+)\s*(.*)$/.exec(l)!;
      (group.options ??= []).push({ k: m[1]!, ...(m[2] ? { t: m[2] } : {}) });
      return;
    }
    const start = /^(\d+)\.\s+(.+)$/.exec(l);
    if (start) {
      const n = Number(start[1]);
      const id = `${cur.id}-q${n}`;
      const tail = /^(.*?)\s+=\s+(.+?)\s+::\s+(.+)$/.exec(start[2]!);
      const row = group.type === "table_completion" ? /^(.+?)\s+\|\s+(.+)$/.exec(tail?.[1] ?? "") : null;
      const ctx = row ? [row[1]!] : heading ? [heading] : null;
      if (tail) {
        const accepted = tail[2]!.split(" / ").map((x) => x.trim());
        q = { id, n, prompt: row?.[2] ?? tail[1]!, ...(ctx ? { ctx } : {}), accepted, line: lineOf(n, fail), why: tail[3]! };
        if (group.options?.length && !group.options.some((o) => o.k === accepted[0])) fail("đáp án không có trong danh sách");
        // Số không tính vào giới hạn từ, vì đề ghi "and/or a number".
        if (group.limit && accepted.some((a) => a.split(/\s+/).filter((w) => !/\d/.test(w)).length > group.limit!)) fail("đáp án vượt giới hạn từ");
      } else {
        q = { id, n, prompt: start[2]!, accepted: [], why: "" };
        good = "";
        bad = [];
      }
      group.qs.push(q);
      return;
    }
    if (!q) return fail("dòng không rõ");
    const item: Question = q;
    if (l.startsWith("+ ")) good = l.slice(2);
    else if (l.startsWith("- ")) bad.push(l.slice(2));
    else if (l.startsWith("= ")) {
      const m = /^=\s+::\s+(.+)$/.exec(l);
      if (!m || !good || bad.length !== 2) return fail("câu trắc nghiệm cần một đáp án đúng, hai đáp án sai và = :: giải thích");
      const before = cur.groups.flatMap((x) => x.qs).filter((x) => x.options).length;
      const pos = (seededHash(cur.id) + [0, 2, 1, 1, 0, 2][before % 6]!) % 3;
      const list = [...bad];
      list.splice(pos, 0, good);
      item.options = list.map((t, i) => ({ k: "ABC"[i]!, t }));
      item.accepted = ["ABC"[pos]!];
      item.line = lineOf(item.n, fail);
      item.why = m[1]!;
    } else if (l.startsWith("~ ")) {
      const [a, b] = l.slice(2).split("<->").map((x) => x.trim());
      const low = (s: string) => s.toLowerCase().replace(/\s+/g, " ");
      const at = item.line ?? lineOf(item.n, fail);
      const near = low(cur.lines.slice(Math.max(0, at - 2), at + 3).map((x) => x.en).join(" "));
      const asked = low([item.prompt, good, ...(item.options ?? []).map((o) => o.t ?? ""), ...(group.options ?? []).map((o) => o.t ?? "")].join(" ").replace("____", item.accepted[0] ?? ""));
      if (!a || !b || !near.includes(low(b))) return fail("vế phải không có trong lời thoại quanh đáp án");
      if (!asked.includes(low(a))) return fail("vế trái không có trong câu hỏi");
      (item.pairs ??= []).push([a, b]);
    }
    else if (l.startsWith("! ")) item.trap = l.slice(2);
    else fail("dòng không rõ");
  });
  if (u) throw new ParseError(file, 0, "thiếu @end");
  return out;
}

export const loadListening = (): ParsedListening[] => (fs.existsSync(DIR) ? readDir(DIR).filter((f) => f.endsWith(".txt")).flatMap(parseListening) : []);

export function listeningPlan(u: ParsedListening): AudioPlan {
  return {
    id: `l/${u.id}`,
    segments: u.lines.map((l, i) => ({
      text: speakable(l.en), voice: u.voices[l.who!]!,
      // Đổi người nói thì nghỉ ngắn, một người nói tiếp thì nghỉ vừa đủ để kịp nghe.
      gap: u.lines[i + 1]?.who === l.who ? 0.5 : 0.35, speed: u.section <= 2 ? 0.95 : 0.97,
      set: (c: Cue) => { l.t = c; },
    })),
  };
}

export function convertListening(write: Write, attach: (p: AudioPlan) => AudioRef | undefined, problems: string[]): { search: { t: string; s: string; k: string; to: string }[] } {
  const all = loadListening();
  const maps = fs.existsSync(`${DIR}/maps.json`) ? readJson<Record<string, unknown>>(`${DIR}/maps.json`) : {};
  for (const u of all) {
    const audio = attach(listeningPlan(u));
    const { voices, ...rest } = u;
    void voices;
    for (const g of u.groups) {
      if (g.map && !maps[g.map]) problems.push(`${u.id}: thiếu bản đồ ${g.map}`);
      for (const x of g.qs) {
        if (!x.accepted.length) problems.push(`${x.id}: thiếu đáp án`);
        // Từ phải điền có thật trong lời thoại ở quanh câu dẫn chứng.
        // Tên được đánh vần "B, R, A, N, D, T" thì ghép lại thành "brandt" rồi mới so.
        const near = u.lines.slice(Math.max(0, x.line! - 1), x.line! + 2).map((l) => l.en.toLowerCase()).join(" ").replace(/\b[a-z](?:, [a-z]\b)+/g, (s) => s.replace(/, /g, ""));
        if (QTYPES[g.type].kind === "text" && !x.accepted.some((a) => near.includes(a.toLowerCase())) && !/\d/.test(x.accepted[0]!)) problems.push(`${x.id}: "${x.accepted[0]}" không có trong lời thoại`);
      }
      const order = g.qs.map((x) => x.line!);
      if (order.some((n, i) => i > 0 && n < order[i - 1]!)) problems.push(`${u.id}: câu hỏi không theo thứ tự bài nghe`);
    }
    write(`listening/${u.id}.json`, { ...rest, dur: Math.round(audio?.dur ?? 0), ...(audio ? { audio } : {}) });
    u.dur = Math.round(audio?.dur ?? 0);
  }
  // Phần thi sau, nói nhanh và nhiều từ lạ thì khó hơn.
  const loads = all.map((u) => { const t = u.lines.map((l) => l.en).join(" "); return [u.section, t.split(/\s+/).length / Math.max(1, u.dur), textLoad(t).rare]; });
  rankLevels(blend(loads)).forEach((l, i) => { all[i]!.level = l; });
  write("listening/index.json", all.map(({ id, title, en, section, topic, level, dur, types, n }) => ({ id, title, en, section, topic, level, dur, types, n })));
  write("listening/maps.json", maps);
  const tests = fs.existsSync(`${DIR}/tests.json`) ? readJson<TestSummary[]>(`${DIR}/tests.json`) : [];
  for (const t of tests) {
    const n = t.parts.reduce((a, p) => a + (all.find((u) => u.id === p)?.n ?? 0), 0);
    if (n !== 40) problems.push(`${t.id}: có ${n} câu, cần 40`);
  }
  write("listening/tests.json", tests);
  return { search: all.map((u) => ({ t: u.title, s: u.en, k: `Listening Part ${u.section}`, to: `/listening/${u.id}` })) };
}
