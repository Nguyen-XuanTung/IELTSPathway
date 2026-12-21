/** Chuyển ngân hàng Reading sang dạng dùng trong ứng dụng và sửa những chỗ làm lộ đáp án. */
import fs from "node:fs";
import type { Option, Passage, PassageSummary, QType, Question, QuestionGroup, TestSummary } from "../../../shared/schemas/practice.js";
import { QTYPES, limitText } from "../../../shared/domain/qtypes.js";
import { markAnswer } from "../../../shared/domain/practice.js";
import { blend, rankLevels, textLoad } from "../difficulty.js";
import { seededHash } from "../learn-parser.js";
import { readBatches, readJson } from "../io.js";

interface RawQ {
  id: string;
  number: number;
  type: QType;
  prompt: string;
  options?: string[];
  wordLimit?: number;
  acceptedAnswers: string[];
  evidence: { paragraphLabel: string; exactQuote: string | null; explanationVi: string; paraphrasePairs?: { questionPhrase: string; passagePhrase: string }[]; distractorNoteVi?: string; strategyTipVi?: string };
}
interface RawPassage {
  id: string;
  title: string;
  subtitle: string;
  topic: string;
  difficulty: string;
  recommendedMinutes: number;
  paragraphs: { label: string; text: string }[];
  questions: RawQ[];
}
interface RawVi {
  id: string;
  titleVi: string;
  paragraphs: { label: string; vi: string; sentences: { en: string; vi: string }[]; summaryVi?: string }[];
  questions?: { id: string; promptVi: string; optionsVi?: Record<string, string> }[];
  keyPhrases?: { term: string; viMeaning: string; explanationVi: string; exampleEn: string; exampleVi: string }[];
}

const ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];
const TF: Record<string, string> = { T: "TRUE", F: "FALSE", NG: "NOT GIVEN", Y: "YES", N: "NO", TRUE: "TRUE", FALSE: "FALSE", YES: "YES", NO: "NO", "NOT GIVEN": "NOT GIVEN" };
const BLANK = "____";
const squash = (s: string) => s.replace(/\s+/g, " ").trim();
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Xáo theo mã câu hỏi: mỗi lần build ra cùng một thứ tự, nhưng không còn quy luật vị trí. */
export function shuffled<T>(items: T[], key: string): T[] {
  return items.map((x, i) => [seededHash(`${key}#${i}`), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
}

function blanks(s: string): string {
  return squash(s.replace(/\[\s*_+\s*\]/g, BLANK).replace(/(?:\[\d+\]\s*)?_{3,}/g, BLANK));
}

/**
 * Bỏ chỉ dẫn tự khai đoạn chứa đáp án: "According to paragraph C, why…" thành "Why…".
 * "is mentioned in paragraph B" chỉ được bỏ "in paragraph B", bỏ cả động từ thì câu hỏi gãy.
 */
export function hideLocation(prompt: string): string {
  return cap(
    squash(
      prompt
        .replace(/^(?:according to|as (?:stated|described|noted|explained) in|based on|in)\s+(?:the (?:text|passage),?\s+)?paragraphs?\s+[A-H](?:\s+and\s+[A-H])?\s*,\s*/i, "")
        .replace(/,?\s*\((?:see )?paragraphs?\s+[A-H]\)/gi, "")
        .replace(/\b(is|are|was|were)(\s+\w+ed|\s+given)\s+in\s+paragraphs?\s+[A-H]\b/gi, "$1$2")
        .replace(/,?\s+(?:according to|as (?:stated|described|noted|explained|mentioned) in|(?:mentioned|described|discussed|cited|given|identified|highlighted|outlined|presented|named) in|in|of|from)\s+paragraphs?\s+[A-H](?:\s+and\s+[A-H])?\b/gi, ""),
    ),
  );
}

/** Dấu hiệu câu hỏi bị cắt hỏng: "…software is?", "…is as evidence", thiếu chủ ngữ hay thừa dấu câu. */
export const brokenPrompt = (s: string): boolean => /\b(?:the|a|an|of|and)\s*[?.]$|\b(?:is|are|was|were)\s*\?$|\b(?:is|are|was|were) as (?:evidence|proof|an example)\b|\s[,?]|,\s*[?.]|\(\s*\)|\bparagraph [A-H]\b/i.test(s.replaceAll(BLANK, "x"));

const bag = (s: string) => new Set(s.toLowerCase().match(/[a-z]{4,}/g) ?? []);
const alike = (a: string, b: string) => {
  const [x, y] = [bag(a), bag(b)];
  return [...x].filter((w) => y.has(w)).length / Math.max(1, Math.min(x.size, y.size)) > 0.5;
};

/** Bài thi thật cho cả nhóm nối câu dùng chung một danh sách. Nguồn cũ soạn mỗi câu một danh sách, nên gộp lại: mọi nửa câu đúng cộng vài nửa câu nhiễu. */
function shareEndings(questions: RawQ[]): RawQ[] {
  const mine = questions.filter((q) => q.type === "matching_sentence_endings");
  if (mine.length < 2) return questions;
  const text = (o: string) => parseOption(o).t ?? "";
  const answer = (q: RawQ) => text(q.options!.find((o) => o === q.acceptedAnswers[0] || parseOption(o).k === q.acceptedAnswers[0] || text(o) === text(q.acceptedAnswers[0]!))!);
  let moved = mine;
  if (new Set(mine.map((q) => q.options!.join("¦"))).size > 1) {
    const right = [...new Set(mine.map(answer))];
    const seen = new Map<string, number>();
    for (const q of mine) for (const o of q.options!) seen.set(text(o), (seen.get(text(o)) ?? 0) + 1);
    const spare: string[] = [];
    for (const [o] of [...seen].sort((a, b) => b[1] - a[1])) {
      if (spare.length < Math.min(3, 8 - right.length) && ![...right, ...spare].some((r) => r === o || alike(r, o))) spare.push(o);
    }
    const options = [...right, ...spare].map((t, i) => `${String.fromCharCode(65 + i)}. ${t}`);
    // Ghi chú về câu nhiễu nhắc chữ cái của danh sách cũ nên không còn dùng được.
    moved = mine.map((q) => ({ ...q, options, acceptedAnswers: [options.find((o) => text(o) === answer(q))!], evidence: { ...q.evidence, distractorNoteVi: undefined } }));
  }
  const at = questions.indexOf(mine[0]!);
  const rest = questions.filter((q) => q.type !== "matching_sentence_endings");
  return [...rest.slice(0, at), ...moved, ...rest.slice(at)];
}

function split(prompt: string, type: QType): { ctx: string[]; prompt: string } {
  let s = blanks(prompt);
  if (type === "matching_headings") return { ctx: [], prompt: `Paragraph ${/paragraph ([A-Z])\b/i.exec(s)?.[1] ?? "?"}` };
  if (type === "matching_features") s = cap(s.replace(/^match the (?:statement|finding|description|feature|claim|idea|contribution|observation)s?(?: to the [^:]+)?:\s*/i, "").replace(/^['"‘“](.*)['"’”]$/, "$1"));
  s = s.replace(/^(?:Diagram|Flow-?chart|Flow chart)\s+((?:Step|Stage|Label)\s)/i, "$1").replace(/^Summary \(\d+\/\d+\):\s*/i, "");
  const table = /^Table\s*[([](.+?)[)\]]\s*:\s*(.+)$/i.exec(s);
  if (table) {
    const head = table[1]!.split("|").map(squash);
    const cells = table[2]!.split("|").map(squash);
    if (cells.length === 1) return { ctx: head, prompt: cells[0]! };
    return { ctx: cells.slice(0, -1).map((c, i) => (head[i] ? `${head[i]}: ${c}` : c)), prompt: `${head[cells.length - 1] ? `${head[cells.length - 1]}: ` : ""}${cells.at(-1)}` };
  }
  const bits = s.replace(/^Table:\s*/i, "").split("|").map(squash).filter(Boolean);
  const at = bits.findIndex((b) => b.includes(BLANK));
  if (bits.length > 1 && at >= 0) return { ctx: bits.filter((_, i) => i !== at), prompt: bits[at]! };
  return { ctx: [], prompt: bits.join(" | ") };
}

const parseOption = (o: string): Option => {
  const m = /^([ivx]+|[A-Z])\s*[.):]\s+(.+)$/s.exec(o);
  return m ? { k: m[1]!, t: squash(m[2]!) } : /^([ivx]+|[A-Z])$/.test(o) ? { k: o } : { k: "", t: squash(o) };
};

/**
 * Đổi chữ cái trong lời giải cho khớp thứ tự phương án mới: "Đáp án D" thành "Đáp án B". Không dùng \b: với cờ u, \b chỉ hiểu chữ ASCII,
 * nên "đáp án D" (chữ đ) từng không bao giờ được đổi. Một cụm có thể nêu nhiều chữ: "phương án B và D".
 */
const LABELLED = /(?<![\p{L}\p{N}])(đáp án|phương án|lựa chọn|tiêu đề|headings?|options?|endings?)(\s+(?:đúng là\s+)?\(?)((?:[A-H]|[ivx]+)(?:\s*(?:,|và|hoặc|or|and|\/)\s*(?:[A-H]|[ivx]+))*)(?![\p{L}\p{N}'])/giu;
const KEY = /(?<!\p{L})([A-H]|[ivx]+)(?!\p{L})/gu;
export function relabel(text: string | undefined, map: Map<string, string>, bare = false): string {
  const swap = (run: string) => run.replace(KEY, (k) => map.get(k) ?? k);
  const out = (text ?? "").replace(LABELLED, (_all, word: string, mid: string, run: string) => `${word}${mid}${swap(run)}`);
  if (!bare) return out;
  /* Câu trắc nghiệm còn nhắc phương án bằng chữ trần: "(A)", "nên D sai", "C và D không có". Không đụng "đoạn D", "18 độ C". */
  const head = /(?:đoạn|paragraph|độ|đáp án|phương án|lựa chọn|options?)\s+(?:đúng là\s+)?\(?$/iu;
  return out.replace(/(?<![\p{L}\p{N}-])([A-D](?:\s*(?:,|và|hoặc)\s*[A-D])*)(?![\p{L}\p{N}'’-])/gu, (run: string, _r: string, at: number, all: string) => {
    const before = all.slice(Math.max(0, at - 16), at);
    const after = all.slice(at + run.length, at + run.length + 5);
    if (head.test(before)) return run;
    const listed = run.length > 1;
    const inParens = before.endsWith("(") && after.startsWith(")");
    return listed || inParens || /^\s+sai\b/u.test(after) ? swap(run) : run;
  });
}

const INSTRUCTION: Partial<Record<QType, [string, string]>> = {
  tfng: ["Do the following statements agree with the information given in the passage?", "TRUE nếu bài nói đúng như vậy, FALSE nếu bài nói ngược lại, NOT GIVEN nếu bài không nhắc tới."],
  ynng: ["Do the following statements agree with the views of the writer?", "YES nếu khớp ý tác giả, NO nếu trái ý tác giả, NOT GIVEN nếu không thể biết tác giả nghĩ gì."],
  multiple_choice: ["Choose the correct letter.", "Chọn một đáp án đúng."],
  matching_information: ["Which paragraph contains the following information?", "Chọn đoạn chứa thông tin. Một đoạn có thể dùng nhiều lần."],
  matching_headings: ["Choose the correct heading for each paragraph.", "Chọn tiêu đề hợp nhất cho từng đoạn. Có tiêu đề thừa."],
  matching_features: ["Match each statement with the correct option.", "Nối từng ý với lựa chọn đúng. Một lựa chọn có thể dùng nhiều lần."],
  matching_sentence_endings: ["Complete each sentence with the correct ending.", "Chọn nửa sau để câu đúng với nội dung bài."],
  sentence_completion: ["Complete the sentences below.", "Hoàn thành câu bằng từ lấy nguyên trong bài."],
  summary_completion: ["Complete the summary below.", "Hoàn thành đoạn tóm tắt bằng từ lấy nguyên trong bài."],
  note_completion: ["Complete the notes below.", "Hoàn thành ghi chú bằng từ lấy nguyên trong bài."],
  table_completion: ["Complete the table below.", "Hoàn thành bảng bằng từ lấy nguyên trong bài."],
  flow_chart_completion: ["Complete the flow-chart below.", "Hoàn thành các bước bằng từ lấy nguyên trong bài."],
  diagram_label_completion: ["Label the diagram below.", "Điền nhãn bằng từ lấy nguyên trong bài."],
  short_answer: ["Answer the questions below.", "Trả lời ngắn bằng từ lấy nguyên trong bài."],
};

export function convertPassage(p: RawPassage, vi: RawVi | undefined, problems: string[]): Passage {
  const text = new Map(p.paragraphs.map((x) => [x.label, squash(x.text)]));
  const order = p.paragraphs.map((x) => x.label);
  const viQ = new Map(vi?.questions?.map((q) => [q.id, q]) ?? []);
  const groups: QuestionGroup[] = [];
  const say = (q: RawQ, msg: string) => problems.push(`${q.id}: ${msg}`);
  const last = { type: "" as string, key: "" };

  for (const q of shareEndings(p.questions)) {
    const info = QTYPES[q.type];
    const isText = info.kind === "text";
    const shared = /^matching/.test(q.type);
    const key = shared ? (q.options ?? []).join("¦") : "";
    let group = groups.at(-1);
    if (!group || last.type !== q.type || last.key !== key) {
      const [en, viNote] = INSTRUCTION[q.type]!;
      group = { type: q.type, en, viNote, qs: [] };
      if (isText) {
        group.limit = q.wordLimit ?? 2;
      }
      if (shared) {
        const opts = (q.options ?? []).map(parseOption);
        // Danh sách tiêu đề và nửa câu thường được soạn theo đúng thứ tự đoạn, nên phải xáo.
        if (q.type === "matching_headings" || q.type === "matching_sentence_endings") {
          const keys = q.type === "matching_headings" ? ROMAN : ["A", "B", "C", "D", "E", "F", "G", "H"];
          group.options = shuffled(opts, `${p.id}${q.type}`).map((o, i) => ({ ...o, k: keys[i]!, vi: o.k }));
        } else group.options = opts.map((o, i) => ({ ...o, k: o.k || String.fromCharCode(65 + i) }));
      }
      groups.push(group);
      last.type = q.type;
      last.key = key;
    }
    if (isText) group.limit = Math.max(group.limit ?? 0, q.wordLimit ?? 0, ...q.acceptedAnswers.slice(0, 1).map((a) => a.split(/\s+/).length));

    const e = q.evidence;
    const body = split(q.type === "matching_headings" ? q.prompt : hideLocation(q.prompt), q.type);
    let accepted = q.acceptedAnswers;
    let options: Option[] | undefined;
    const map = new Map<string, string>();
    if (/^(tfng|ynng)$/.test(q.type)) {
      accepted = [...new Set(q.acceptedAnswers.map((a) => TF[a.toUpperCase()] ?? a))];
      const allowed = q.type === "tfng" ? ["TRUE", "FALSE", "NOT GIVEN"] : ["YES", "NO", "NOT GIVEN"];
      if (accepted.length !== 1 || !allowed.includes(accepted[0]!)) say(q, `đáp án ${q.type} không hợp lệ: ${accepted.join(", ")}`);
    } else if (info.kind === "choice") {
      const raw = (q.options ?? []).map(parseOption);
      const same = (o: Option) => q.acceptedAnswers.some((a) => a === o.k || squash(a) === squash(`${o.k}. ${o.t ?? ""}`) || a === o.t || parseOption(a).t === o.t && !!o.t);
      const right = raw.filter(same);
      if (right.length !== 1) say(q, `không xác định được đáp án trong ${raw.length} lựa chọn`);
      if (q.type === "multiple_choice") {
        const tr = Object.entries(viQ.get(q.id)?.optionsVi ?? {});
        options = shuffled(raw, q.id).map((o, i) => {
          const k = String.fromCharCode(65 + i);
          map.set(o.k, k);
          const v = tr.find(([x]) => x === o.k || parseOption(x).t === o.t)?.[1];
          return { k, t: o.t!, ...(v ? { vi: v.replace(/^[A-D][.)]\s*/, "") } : {}) };
        });
        accepted = right.map((o) => map.get(o.k)!);
      } else {
        const now = group.options!;
        for (const o of raw) map.set(o.k, now.find((x) => x.t === o.t && (o.t || x.k === o.k))?.k ?? o.k);
        accepted = right.map((o) => map.get(o.k)!);
      }
    } else if (!body.prompt.includes(BLANK) && q.type !== "short_answer") say(q, "câu điền từ không có chỗ trống");

    if (accepted[0] !== "NOT GIVEN") {
      const where = text.get(e.paragraphLabel);
      if (!where) say(q, `không có đoạn ${e.paragraphLabel}`);
      else if (!e.exactQuote || !where.includes(squash(e.exactQuote))) say(q, "trích dẫn không có trong đoạn");
      if (isText && where) {
        const flat = (x: string) => x.toLowerCase().replace(/[-–]/g, " ").replace(/[’]/g, "'");
        if (!q.acceptedAnswers.some((a) => flat([...text.values()].join(" ")).includes(flat(a)))) say(q, `đáp án "${q.acceptedAnswers[0]}" không có nguyên văn trong bài`);
      }
    }
    // Chỉ giữ cặp diễn đạt lại khi vế bên câu hỏi còn thấy trên màn hình.
    const shown = [body.prompt, ...body.ctx, ...(options ?? group.options ?? []).map((o) => o.t ?? "")].join(" ").toLowerCase();
    const pairs = (e.paraphrasePairs ?? []).filter((x) => x.questionPhrase.toLowerCase().split(/\s*(?:\.\.\.|…)\s*/).every((part) => shown.includes(part))).map((x) => [x.questionPhrase, x.passagePhrase] as [string, string]);
    const mc = q.type === "multiple_choice";
    const out: Question = {
      id: q.id, n: 0, prompt: body.prompt, accepted, para: e.paragraphLabel, why: relabel(e.explanationVi, map, mc),
      ...(body.ctx.length ? { ctx: body.ctx } : {}),
      ...(options ? { options } : {}),
      ...(viQ.get(q.id)?.promptVi ? { vi: hideViLocation(viQ.get(q.id)!.promptVi) } : {}),
      ...(e.exactQuote ? { quote: squash(e.exactQuote) } : {}),
      ...(pairs.length ? { pairs } : {}),
      ...(e.distractorNoteVi ? { trap: relabel(e.distractorNoteVi, map, mc) } : {}),
      ...(e.strategyTipVi ? { tip: relabel(e.strategyTipVi, map, mc) } : {}),
    };
    if (q.type !== "matching_headings" && brokenPrompt(out.prompt)) say(q, `câu hỏi bị gãy: "${out.prompt}"`);
    if (markAnswer(group, out, accepted[0]) !== "right") say(q, `bộ chấm không nhận chính đáp án "${accepted[0]}"`);
    group.qs.push(out);
  }

  // Dạng nào đi theo thứ tự bài đọc thì xếp lại theo vị trí bằng chứng.
  for (const g of groups) {
    const info = QTYPES[g.type];
    if (info.ordered === true || g.type === "tfng" || g.type === "ynng") {
      const pos = (q: Question) => order.indexOf(q.para ?? "") * 1e5 + Math.max(0, text.get(q.para ?? "")?.indexOf(q.quote ?? "") ?? 0);
      g.qs.sort((a, b) => pos(a) - pos(b));
    }
    if (g.type === "matching_headings") g.qs.sort((a, b) => a.prompt.localeCompare(b.prompt));
    if (g.options) for (const o of g.options) delete o.vi;
    if (g.limit) g.en += ` Write ${limitText(g.limit)} from the passage for each answer.`;
    if (g.limit) g.viNote += ` Tối đa ${g.limit} từ.`;
  }
  let n = 0;
  for (const g of groups) for (const q of g.qs) q.n = ++n;

  const viPara = new Map(vi?.paragraphs.map((x) => [x.label, x]) ?? []);
  return {
    id: p.id, title: p.title, subtitle: p.subtitle, vi: vi?.titleVi ?? "", topic: p.topic, level: 2, mins: p.recommendedMinutes,
    words: [...text.values()].reduce((a, t) => a + t.split(/\s+/).length, 0),
    types: [...new Set(groups.map((g) => g.type))], n,
    paras: p.paragraphs.map((x) => {
      const v = viPara.get(x.label);
      const sentences = (v?.sentences ?? []).map((s) => [squash(s.en), squash(s.vi)] as [string, string]);
      if (sentences.map((s) => s[0]).join(" ") !== text.get(x.label)) problems.push(`${p.id} đoạn ${x.label}: bản dịch từng câu lệch bản gốc`);
      return { label: x.label, text: text.get(x.label)!, vi: v?.vi ?? "", sentences, ...(v?.summaryVi ? { gist: v.summaryVi } : {}) };
    }),
    groups,
    phrases: (vi?.keyPhrases ?? []).map((k) => ({ en: k.term, vi: k.viMeaning, note: k.explanationVi, ex: k.exampleEn, exVi: k.exampleVi })),
  };
}

const hideViLocation = (s: string) => cap(squash(s.replace(/^(?:Theo|Trong|Ở)\s+đoạn\s+[A-H]\s*,\s*/i, "").replace(/\s*(?:theo|trong|ở|được nêu ở|được nhắc tới trong)\s+đoạn\s+[A-H]\b/gi, "")));

export function loadReading(problems: string[]): { passages: Passage[]; tests: TestSummary[] } {
  const batches = fs.readdirSync("content/reading").filter((f) => /^batch-\d+\.json$/.test(f)).sort();
  const raw = batches.flatMap((f) => readJson<RawPassage[]>(`content/reading/${f}`));
  const vi = new Map(readBatches<RawVi>("content/translations/reading").map((v) => [v.id, v]));
  const passages = raw.map((p) => convertPassage(p, vi.get(p.id), problems));
  const load = (p: Passage) => textLoad(p.paras.map((x) => x.text).join(" "));
  rankLevels(blend(passages.map((p) => [load(p).sentence, load(p).rare, p.words / 1000]))).forEach((l, i) => { passages[i]!.level = l; });
  const held = readJson<{ readingTest: { id: string; passages: RawPassage[] } }>("content/assessment/unseen-readiness.json").readingTest;
  const heldVi = heldTranslations();
  const extra = held.passages.map((p) => convertPassage(p, heldVi.get(p.id), problems));
  const tests: TestSummary[] = readJson<{ id: string; difficulty: string; passageIds: string[] }[]>("content/reading/tests.json").map((t, i) => ({
    id: t.id, title: `Đề đọc ${i + 1}`, parts: t.passageIds,
  }));
  tests.push({ id: held.id, title: `Đề đọc ${tests.length + 1}`, parts: extra.map((p) => p.id), heldOut: true });
  for (const t of tests) {
    const n = t.parts.reduce((a, id) => a + ([...passages, ...extra].find((p) => p.id === id)?.n ?? 0), 0);
    if (n !== 40) problems.push(`${t.id}: có ${n} câu, cần 40`);
  }
  return { passages: [...passages, ...extra], tests };
}

function heldTranslations(): Map<string, RawVi> {
  const dir = "content/translations/assessment";
  const out = new Map<string, RawVi>();
  const visit = (x: unknown): void => {
    if (Array.isArray(x)) x.forEach(visit);
    else if (x && typeof x === "object") {
      const o = x as Record<string, unknown>;
      if (typeof o.id === "string" && typeof o.titleVi === "string" && Array.isArray(o.paragraphs)) out.set(o.id, o as unknown as RawVi);
      Object.values(o).forEach(visit);
    }
  };
  for (const f of fs.readdirSync(dir)) visit(readJson(`${dir}/${f}`));
  return out;
}

export const summary = ({ id, title, vi, topic, level, mins, words, types, n }: Passage): PassageSummary => ({ id, title, vi, topic, level, mins, words, types, n });
