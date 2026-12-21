/** Ngữ pháp, từ vựng nâng cao, cụm từ, chủ đề. */
import { makeCounter, wordLevel } from "../difficulty.js";
import { readBatches, readJson, type Write } from "../io.js";
import { topicName, VOCAB_TOPIC } from "../../../shared/domain/topics.js";
import { seededHash } from "../learn-parser.js";
import type { SearchItem } from "../library.js";
import { loadGrammarNotes } from "../grammar-notes.js";
import { shuffled } from "./reading.js";
import fs from "node:fs";
import { pronFor } from "../pron.js";
import { hasWord, readExtraExamples } from "../extra-examples.js";

type Any = Record<string, unknown>;
type Pair = { en: string; vi: string };

export interface Mcq {
  ask: string;
  s?: string;
  options: string[];
  answer: number;
  why: string;
  vi?: string;
}
/** Xáo phương án theo mã câu, tránh để đáp án đúng luôn đứng đầu. */
export function mcq(key: string, ask: string, options: string[], right: string, why: string, s?: string, vi?: string): Mcq | null {
  const uniq = [...new Set(options)];
  if (!uniq.includes(right) || uniq.length < 2) return null;
  const list = shuffled(uniq, key);
  return { ask, options: list, answer: list.indexOf(right), why, ...(s ? { s } : {}), ...(vi ? { vi } : {}) };
}

export const GRAMMAR_GROUPS: [string, string, string[]][] = [
  ["cau", "Câu và mệnh đề", ["sentence_structure", "clauses", "parts_of_speech", "agreement", "parallelism", "punctuation"]],
  ["thi", "Thì của động từ", ["tenses"]],
  ["danh-tu", "Danh từ, mạo từ, lượng từ", ["nouns", "articles", "quantifiers", "prepositions"]],
  ["dong-tu", "Động từ và thể bị động", ["modals", "passive_voice", "voice", "verb_patterns", "conditionals"]],
  ["so-sanh", "So sánh và số liệu", ["comparison", "comparisons", "data_trends", "task1_data", "modifiers"]],
  ["noi-y", "Nối ý và nhấn mạnh", ["cohesion", "emphasis", "inversion"]],
  ["van-phong", "Văn phong", ["academic_register", "academic_style", "register", "editing"]],
  ["loi-viet", "Lỗi người Việt hay gặp", ["vietnamese_traps"]],
];
const groupOf = (cat: string) => GRAMMAR_GROUPS.find(([, , c]) => c.includes(cat))?.[0] ?? "cau";

interface GrammarItem {
  id: string;
  title: string;
  group: string;
  hook: string;
  keys: string;
}
type Fix = { no: string; ok: string; vi: string; why: string };

export function convertGrammar(write: Write, problems: string[]): { search: SearchItem[]; index: GrammarItem[]; mistakes: { group: string; items: Fix[] }[] } {
  const mistakes = new Map<string, Fix[]>();
  const notes = loadGrammarNotes();
  const vi = new Map(readBatches<Any>("content/translations/grammar").map((x) => [x.id as string, x]));
  const visuals = readJson<Any[]>("content/visuals/grammar-visuals.json");
  const index: GrammarItem[] = [];
  /** `keys`: tên gọi trong sách ngữ pháp, để gõ "mạo từ" hay "bị động" đều tìm ra mục có tiêu đề gọn hơn. */
  const emit = (id: string, keys: string, data: Any & { title: string; group: string; hook: string }) => {
    write(`grammar/${id}.json`, { id, ...data });
    index.push({ id, title: data.title, group: data.group, hook: data.hook, keys });
  };
  for (const g of readBatches<Any>("content/grammar")) {
    const id = g.id as string;
    const v = (vi.get(id) ?? {}) as { examples?: Pair[]; guidedExercises?: { id: string; sentenceVi: string }[]; errorFixes?: { id: string; rightVi: string }[] };
    const n = notes.get(id);
    const group = groupOf(g.category as string);
    const fixes: Fix[] = ((g.errorFixes as Any[]) ?? []).map((e) => ({ no: e.faultySentence as string, ok: e.correctedSentence as string, why: e.explanationVi as string, vi: v.errorFixes?.find((x) => x.id === e.id)?.rightVi ?? "" }));
    mistakes.set(group, [...(mistakes.get(group) ?? []), ...fixes]);
    if (!n) problems.push(`${id}: chưa có phần tóm tắt ngắn`);
    // Mỗi sơ đồ của bản cũ có một cặp đúng sai và một câu kiểm tra nhanh.
    const cards = visuals.filter((x) => x.grammarLessonId === id) as { exampleEn: string; contrastErrorEn: string; contrastSoft?: boolean; explanationVi: string; miniCheck: { questionVi: string; options: string[]; correctAnswer: string; explanationVi: string } }[];
    const quiz = [
      ...(g.guidedExercises as Any[]).map((e) => mcq(`${id}${e.id as string}`, e.promptVi as string, (e.options ?? []) as string[], e.correctAnswer as string, e.explanationVi as string, /^_+$/.test(e.sentenceEn as string) ? undefined : (e.sentenceEn as string), v.guidedExercises?.find((x) => x.id === e.id)?.sentenceVi)),
      ...(g.conceptChecks as Any[]).map((e) => mcq(`${id}${e.id as string}`, e.questionVi as string, e.options as string[], e.correctAnswer as string, e.explanationVi as string)),
      ...cards.map(({ miniCheck: c }, i) => mcq(`${id}card${i}`, c.questionVi, c.options, c.correctAnswer, c.explanationVi)),
    ].filter((x): x is Mcq => !!x);
    emit(id, g.title as string, {
      title: n?.title ?? (g.title as string), group, hook: n?.use ?? (g.usageContextVi as string), band: g.difficulty, figs: n?.figs ?? [],
      rules: n?.rules ?? [], vs: n?.vs ?? [], say: n?.say ?? [], write: n?.write ?? [], detail: [g.explanationVi, ...(n?.traps.length ? (g.vietnameseTrapsVi as string[]) : [])].join("\n"), traps: n?.traps.length ? n.traps : g.vietnameseTrapsVi,
      examples: [
        // soft: câu bên trái đúng ngữ pháp nhưng chưa hay (văn phong, nói quá), giao diện không gạch là sai.
        ...(g.examples as Any[]).map((e) => ({ ok: e.correct, no: e.incorrect, why: e.analysisVi, vi: v.examples?.find((x) => x.en === e.correct)?.vi ?? "", ...(e.soft ? { soft: true } : {}) })),
        ...cards.map((c) => ({ ok: c.exampleEn, no: c.contrastErrorEn, why: c.explanationVi, vi: "", ...(c.contrastSoft ? { soft: true } : {}) })),
      ],
      quiz,
      fixes,
      drills: ((g.similarDrills as Any[]) ?? []).map((d) => ({ vi: d.vietnamese, en: (d.acceptableEnglish as string[])[0], more: (d.acceptableEnglish as string[]).slice(1), note: d.keyStructureNoteVi })),
      own: { task: g.independentPromptVi, en: g.independentModelEn },
    });
  }
  for (const [id, n] of notes) {
    if (index.some((x) => x.id === id)) continue;
    emit(id, n.rules.map((r) => r.form).join(" "), {
      title: n.title, group: n.group ?? "cau", hook: n.use, figs: n.figs, rules: n.rules, vs: n.vs, say: n.say, write: n.write, detail: "", traps: n.traps,
      examples: n.pairs, quiz: n.quiz.map((q, i) => mcq(`${id}${i}`, q.ask, [q.right, ...q.wrong], q.right, q.why)).filter((x): x is Mcq => !!x), fixes: [],
      drills: n.drills.map((d) => ({ ...d, more: [], note: "" })), own: n.own ? { task: n.own.vi, en: n.own.en } : null,
    });
  }
  const order = GRAMMAR_GROUPS.map(([id]) => id);
  index.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || (notes.get(a.id)?.order ?? 99) - (notes.get(b.id)?.order ?? 99));
  write("grammar/index.json", { groups: GRAMMAR_GROUPS.map(([id, name]) => ({ id, name })), items: index });
  const groupsOut = GRAMMAR_GROUPS.filter(([id]) => mistakes.get(id)?.length).map(([id, name]) => ({ group: name, items: mistakes.get(id)! }));
  return { index, mistakes: groupsOut, search: index.map((x) => ({ t: x.title, s: x.hook, k: "Ngữ pháp", to: `/grammar/${x.id}` })) };
}

/** Phân loại bài tập cũ theo kỹ năng và dạng, xáo đáp án, bỏ bài không chấm được. */
export function convertExercises(write: Write, problems: string[]): void {
  const KEEP: Record<string, string> = { grammar: "Ngữ pháp", vocabulary: "Từ vựng", paraphrasing: "Diễn đạt lại", writing_task_1: "Writing Task 1", writing_task_2: "Writing Task 2", speaking: "Speaking", reading: "Reading" };
  const sets = new Map<string, Any[]>();
  for (const e of readBatches<Any>("content/exercises")) {
    const skill = e.targetSkill as string;
    const right = (e.acceptedAnswers as string[])[0]!;
    const opts = (e.options as string[] | undefined) ?? [];
    const base = { id: e.id, title: e.title };
    let item: Any | null = null;
    if (opts.length > 1) {
      const m = mcq(e.id as string, e.promptVi as string, opts, right, e.explanationVi as string, e.stimulusEn as string);
      if (!m) problems.push(`${e.id as string}: đáp án không nằm trong lựa chọn`);
      else item = { ...base, ...m };
    } else item = { ...base, ask: e.promptVi, s: e.stimulusEn, accepted: e.acceptedAnswers, why: e.explanationVi };
    if (item) sets.set(skill, [...(sets.get(skill) ?? []), item]);
  }
  const index: Any[] = [];
  for (const [skill, items] of sets) {
    const size = 20;
    const parts = Math.ceil(items.length / size);
    for (let i = 0; i < parts; i++) write(`drills/${skill}-${i + 1}.json`, items.slice(i * size, i * size + size));
    index.push({ id: skill, name: KEEP[skill] ?? skill, n: items.length, parts });
  }
  write("drills/index.json", index);
}

export function convertVocab(write: Write, ipa: Record<string, [string, string]>, texts: string[], problems: string[]): { search: SearchItem[]; topics: { topic: string; n: number }[]; link: Map<string, string> } {
  const byTopic = new Map<string, Any[]>();
  const link = new Map<string, string>();
  const hooks = new Map<string, string>();
  const count = makeCounter(texts);
  for (let i = 1; i <= 8; i++) for (const v of readJson<Any[]>(`content/visuals/vocab-visuals-0${i}.json`)) hooks.set(v.vocabId as string, v.memoryHookVi as string);
  // Ảnh chụp cho từ cụ thể, chọn tay từ Wikimedia Commons. Nguồn và giấy phép đi kèm từng ảnh.
  const photos = readJson<Record<string, { f: string; alt: string; author: string; license: string; url: string }>>("content/learn/word-photos.json");
  const used = new Set<string>();
  const photoOf = (word: string) => {
    const p = photos[word.toLowerCase()];
    if (!p || !fs.existsSync(`public/photos/w/${p.f}.webp`)) return {};
    used.add(word.toLowerCase());
    return { photo: { src: `/photos/w/${p.f}.webp`, alt: p.alt, credit: { author: p.author, license: p.license, url: p.url } } };
  };
  const extra = readExtraExamples(problems);
  for (const w of readBatches<Any>("content/vocabulary")) {
    const raw = w.topic as string;
    const topic = VOCAB_TOPIC[raw] ?? (/^task1/.test(raw) ? "task1" : raw);
    const p = ipa[(w.word as string).toLowerCase()];
    const list = byTopic.get(topic) ?? [];
    const seen = count(w.word as string);
    const ex = w.exercise as Record<string, string> | undefined;
    const own = [{ en: w.exampleEn as string, vi: w.exampleVi as string }, ...(ex?.expectedEnglish && ex.translationPromptVi ? [{ en: ex.expectedEnglish, vi: ex.translationPromptVi }] : [])];
    const more = extra.get(w.id as string);
    if (more) {
      extra.delete(w.id as string);
      if (more.word.toLowerCase() !== (w.word as string).toLowerCase()) problems.push(`vocab-ex: ${w.id as string} là "${w.word as string}", không phải "${more.word}"`);
      for (const e of more.ex) {
        if (!hasWord(e.en, w.word as string)) problems.push(`vocab-ex: câu của "${w.word as string}" không có từ này: ${e.en}`);
        if (own.some((o) => o.en.toLowerCase() === e.en.toLowerCase())) problems.push(`vocab-ex: câu trùng: ${e.en}`);
        else own.push(e);
      }
    }
    list.push({
      id: w.id, w: w.word, pos: w.partOfSpeech, vi: w.viMeaning, lv: wordLevel(w.word as string, seen), seen, reg: w.register, us: p?.[0] ?? "", uk: p?.[1] ?? (w.ipa as string).replace(/[/.]/g, ""),
      ex: own,
      col: w.collocations, fam: w.wordFamily, near: (w.nearSynonyms as Any[]).map((n) => ({ en: n.word, vi: n.nuanceVi })), para: w.paraphraseOptions, err: w.commonErrorVi,
      ...(hooks.get(w.id as string) ? { hook: hooks.get(w.id as string) } : {}), ...(ex?.gapSentence ? { gap: ex.gapSentence, gapA: ex.answer } : {}),
      ...photoOf(w.word as string),
      ...pronFor(w.word as string, w.partOfSpeech as string),
    });
    byTopic.set(topic, list);
    link.set((w.word as string).toLowerCase(), `/vocabulary/chu-de/${topic}/${w.id as string}`);
  }
  for (const k of Object.keys(photos)) if (!used.has(k)) problems.push(`ảnh từ vựng không khớp từ nào: ${k}`);
  for (const id of extra.keys()) problems.push(`vocab-ex: không có từ mã ${id}`);
  const topics = [...byTopic].map(([topic, l]) => ({ topic, name: topic === "task1" ? "Số liệu và xu hướng" : topicName(topic), n: l.length }));
  for (const [topic, l] of byTopic) {
    write(`vocab/${topic}.json`, l.sort((a, b) => (a.lv as number) - (b.lv as number) || (b.seen as number) - (a.seen as number) || seededHash(a.id as string) - seededHash(b.id as string)));
    const seen = new Set<string>();
    for (const w of l) {
      const k = (w.w as string).toLowerCase();
      if (seen.has(k)) problems.push(`${w.id as string}: từ lặp trong chủ đề ${topic}: ${k}`);
      seen.add(k);
    }
  }
  write("vocab/ids.json", Object.fromEntries([...byTopic].flatMap(([t, items]) => items.map((w) => [w.id as string, t]))));
  write("vocab/index.json", topics);
  const search = [...byTopic].flatMap(([topic, l]) => l.map((w) => ({ t: w.w as string, s: w.vi as string, k: "Từ vựng", to: `/vocabulary/chu-de/${topic}/${w.id as string}` })));
  return { search, topics, link };
}

const ORDER = ["foundation", "developing", "independent", "advanced"];
/** 119 nhãn chủ đề rời rạc gom về 14 nhóm dễ chọn. Nhóm đứng trước được xét trước. */
const PHRASE_GROUPS: [string, string, RegExp][] = [
  ["giao-tiep", "Giao tiếp và quan hệ", /communicat|social|relation|friend|storytell|family/],
  ["cam-xuc", "Cảm xúc và tính cách", /feel|growth|mistakes|mindset|responsib|psychology|opportunit/],
  ["an-uong", "Ăn uống và bếp núc", /kitchen|cook|food|recipe|grocery/],
  ["suc-khoe", "Sức khỏe", /health|fitness|clinic|injury|nutrition|sleep/],
  ["hoc-tap", "Học tập", /stud|school|education|learning|reading|librar|peer|attention|universit|memor/],
  ["cong-nghe", "Công nghệ và lập trình", /techn|coding|software|debug|version|code|deploy|incident/],
  ["cong-viec", "Công việc và giải quyết vấn đề", /work|team|deadline|plan|problem|decision|time-man|time_man|future|customer/],
  ["tien-bac", "Tiền bạc và mua sắm", /financ|budget|saving|purchas|econom|shopping|consumer|bills/],
  ["di-lai", "Đi lại và thành phố", /travel|transport|commut|urban-cit|urban_cit|city/],
  ["moi-truong", "Môi trường", /environ|climate|biodiv|grid|water|tree/],
  ["khoa-hoc", "Khoa học và số liệu", /scien|experiment|data|hypoth/],
  ["so-thich", "Sở thích và nghệ thuật", /photo|music|craft|hobb|leisure|free/],
  ["xa-hoi", "Xã hội và truyền thông", /society|media|culture|history|community/],
  ["doi-song", "Đời sống hằng ngày", /./],
];

export function convertPhrases(write: Write): void {
  const all = readBatches<Any>("content/discovery/phrases").map((p) => ({
    id: p.id, en: p.headwordOrChunkEn, topic: p.topic as string, level: p.level, vi: p.meaningInContextVi, note: p.simpleEnDefinition, col: p.collocations,
    ex: [{ en: p.secondExampleEn, vi: p.secondExampleVi }, ...(p.originalSentenceEn ? [{ en: p.originalSentenceEn, vi: "" }] : [])], err: p.commonMistakeVi,
  }));
  const index: Any[] = [];
  const rest = new Set(all);
  for (const [id, name, re] of PHRASE_GROUPS) {
    const items = [...rest].filter((p) => re.test(p.topic));
    items.forEach((p) => rest.delete(p));
    items.sort((a, b) => ORDER.indexOf(a.level as string) - ORDER.indexOf(b.level as string));
    write(`phrases/${id}.json`, items);
    index.push({ id, name, n: items.length });
  }
  write("phrases/index.json", index);
}
