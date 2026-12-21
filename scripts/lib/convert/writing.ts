import fs from "node:fs";
import { readBatches, readJson, type Write } from "../io.js";
import { topicName } from "../../../shared/domain/topics.js";
import type { SearchItem } from "../library.js";
import { shuffled } from "./reading.js";

type Pair = { en: string; vi: string };
interface Sentence extends Pair {
  /** Số thứ tự đoạn trong bài mẫu. */
  p: number;
  role?: string;
}
interface Expr extends Pair {
  note?: string;
}
type Any = Record<string, unknown>;

/** Gắn từng câu đã dịch vào đúng đoạn của bài mẫu. Câu nào không khớp nguyên văn thì báo lỗi. */
function byParagraph(id: string, text: string, list: (Pair & { roleVi?: string })[], problems: string[]): Sentence[] {
  const paras = text.split(/\n\s*\n/).map((s) => s.replace(/\s+/g, " ").trim());
  let p = 0;
  let at = 0;
  const out = list.map((s) => {
    const en = s.en.replace(/\s+/g, " ").trim();
    for (let i = p; i < paras.length; i++) {
      const pos = paras[i]!.indexOf(en, i === p ? at : 0);
      if (pos >= 0) {
        p = i;
        at = pos + en.length;
        return { en, vi: s.vi, p, ...(s.roleVi ? { role: s.roleVi } : {}) };
      }
    }
    problems.push(`${id}: câu dịch không khớp bài mẫu: ${en.slice(0, 50)}`);
    return { en, vi: s.vi, p };
  });
  const a = paras.join(" ").length;
  const b = out.map((s) => s.en).join(" ").length;
  if (Math.abs(a - b) > 4) problems.push(`${id}: bài mẫu ${a} ký tự, bản câu ${b} ký tự`);
  return out;
}
/** Ghi chú cũ hay mở đầu bằng "Bài đạt Band 7.5 nhờ". Không ai chấm các bài mẫu này nên bỏ phần tự cho điểm, giữ phần giải thích. */
export const noBand = (s: unknown): string =>
  typeof s !== "string" ? "" : s.replace(/^(?:Bài mẫu|Bài viết|Bài|Đây là bài mẫu|Bài làm)(?: này)? (?:xứng đáng |hoàn toàn |có thể )?(?:đạt|ở|chạm)(?: mức| ngưỡng)? ?Band [\d.]+\+? (?=nhờ|vì|do|bởi|khi|với)/i, "Bài viết tốt ").replace(/^Đây là bài mẫu nhờ/, "Bài viết tốt nhờ").replace(/^Bài đạt chất lượng nhờ/, "Bài viết tốt nhờ").replace(/\s*\(?\bBand \d(?:[.,]\d)?\+?\)?/gi, "");
const expr = (list: { term: string; viMeaning: string; explanationVi?: string }[] | undefined): Expr[] =>
  (list ?? []).map((e) => ({ en: e.term, vi: e.viMeaning, ...(e.explanationVi ? { note: e.explanationVi } : {}) }));

export const T1_KIND: Record<string, string> = { line: "Biểu đồ đường", bar: "Biểu đồ cột", pie: "Biểu đồ tròn", table: "Bảng số liệu", mixed: "Kết hợp", map: "Bản đồ", process: "Quy trình" };
export const T2_TYPE: Record<string, string> = {
  opinion: "Nêu quan điểm", agree_disagree: "Đồng ý hay không", discuss_both_views: "Bàn cả hai phía", advantages_disadvantages: "Lợi và hại", outweigh: "Lợi có hơn hại",
  problems_solutions: "Vấn đề và giải pháp", causes_effects: "Nguyên nhân và hệ quả", two_part: "Hai câu hỏi", positive_negative: "Tích cực hay tiêu cực", mixed_type: "Kết hợp",
};
const GROUP_T2: Record<string, string> = {
  agree_or_disagree: "agree_disagree", to_what_extent: "agree_disagree", opinion: "opinion", discuss_both_views: "discuss_both_views", advantages_disadvantages: "advantages_disadvantages",
  outweigh: "outweigh", advantages_outweigh: "outweigh", problems_solutions: "problems_solutions", problem_solution: "problems_solutions", causes_effects: "causes_effects", causes_solutions: "causes_effects",
  two_part: "two_part", two_part_question: "two_part", positive_negative: "positive_negative", mixed_type: "mixed_type", mixed_questions: "mixed_type", direct_questions: "two_part", two_part_questions: "two_part", positive_or_negative: "positive_negative",
};

export function convertWriting(write: Write, problems: string[]): SearchItem[] {
  const viT1 = new Map(readBatches<Any>("content/translations/writing-task1").map((x) => [x.id as string, x]));
  const viT2 = new Map(readBatches<Any>("content/translations/writing-task2").map((x) => [x.id as string, x]));
  const maps = new Map(readBatches<Any>("content/writing-task2/idea-maps").map((x) => [x.task2Id as string, x]));
  const index: { t1: Any[]; t2: Any[] } = { t1: [], t2: [] };

  for (const x of readBatches<Any>("content/writing-task1")) {
    const v = viT1.get(x.id as string) ?? {};
    const id = x.id as string;
    write(`writing/${id}.json`, {
      id, task: 1, title: x.title, topic: x.topic, band: x.difficulty, kind: x.chartType, prompt: x.promptEn, promptVi: v.promptVi ?? "", visual: x.visualSpec, visualVi: v.visual ?? null,
      tense: x.timeTenseNoteVi, features: x.keyFeaturesVi, outline: x.outlineVi, hints: x.hints, traps: x.vietL1TrapsVi,
      model: byParagraph(id, x.modelBand75En as string, (v.modelSentences ?? []) as Pair[], problems), note: noBand(x.explanationVi), expr: expr(v.usefulExpressions as never),
    });
    index.t1.push({ id, title: x.title, kind: x.chartType, band: x.difficulty });
  }
  for (const x of readBatches<Any>("content/playbook/writing-task1-samples")) {
    const id = x.id as string;
    const spec = x.visualSpec as { kind: string };
    write(`writing/${id}.json`, {
      id, task: 1, title: x.title, topic: x.topic, band: x.difficulty, kind: spec.kind, prompt: x.promptEn, promptVi: x.promptVi, visual: spec, visualVi: null,
      features: x.keyFeaturesVi, outline: { body: x.groupingNoteVi }, hints: [], traps: [],
      model: byParagraph(id, x.essayEn as string, x.annotatedSentences as Pair[], problems), expr: [],
    });
    index.t1.push({ id, title: x.title, kind: spec.kind, band: x.difficulty, annotated: true });
  }

  for (const x of readBatches<Any>("content/writing-task2")) {
    const id = x.id as string;
    const v = viT2.get(id) ?? {};
    const m = maps.get(id) as (Any & { branches?: Any[] }) | undefined;
    const an = x.promptAnalysisVi as Record<string, string>;
    write(`writing/${id}.json`, {
      id, task: 2, title: x.title, topic: x.topic, band: x.difficulty, kind: x.questionType, prompt: x.promptEn, promptVi: v.promptVi ?? "",
      scope: an.scope, requirement: an.requirement, trap: an.offTopicTrapVi, keywords: m?.keywords ?? [],
      approaches: x.approaches,
      ideas: (m?.branches ?? []).map((b) => ({ side: b.stance, vi: b.claimVi, en: b.claimEn, why: b.reasonVi, explain: b.explanationEn, example: b.exampleEn, result: b.resultEn, counter: b.counterArgumentVi })),
      hints: x.hints, traps: x.commonErrorsVi, model: byParagraph(id, x.modelBand75En as string, (v.modelSentences ?? []) as Pair[], problems), note: noBand(x.explanationVi),
      expr: expr(v.usefulCollocations as never), micro: ((x.microExercises ?? []) as Any[]).map((e) => (Array.isArray(e.options) ? { ...e, options: shuffled(e.options as string[], `${id}${e.id as string}`) } : e)),
    });
    index.t2.push({ id, title: x.title, kind: x.questionType, topic: x.topic, band: x.difficulty });
  }
  for (const x of readBatches<Any>("content/playbook/writing-task2-samples")) {
    const id = x.id as string;
    const kind = GROUP_T2[x.groupKey as string];
    if (!kind) problems.push(`${id}: dạng đề lạ ${String(x.groupKey)}`);
    write(`writing/${id}.json`, {
      id, task: 2, title: x.title, topic: x.topicKey, band: x.difficulty, kind: kind ?? "opinion", prompt: x.promptEn, promptVi: x.promptVi,
      scope: x.recognitionGuideVi, requirement: x.stanceGuideVi, trap: ((x.offTopicTrapsVi as string[]) ?? []).join(" "), keywords: [], approaches: [], ideas: [], choice: x.argumentSelectionVi, plan: x.paragraphPlanVi,
      hints: [], traps: [], model: byParagraph(id, x.essayEn as string, x.annotatedSentences as Pair[], problems), expr: [], micro: [],
      transfer: { en: x.adaptationPromptEn, vi: x.adaptationPromptVi },
    });
    index.t2.push({ id, title: x.title, kind: kind ?? "opinion", topic: x.topicKey, band: x.difficulty, annotated: true });
  }
  write("writing/index.json", index);

  /* Đề chưa kèm bài mẫu, dành cho thi thử. */
  const unseen = readJson<{ task1Prompts: Any[]; task2Prompts: Any[] }>("content/playbook/unseen-transfer.json");
  write("writing/fresh.json", {
    t1: unseen.task1Prompts.map((x) => ({ id: x.id, prompt: x.promptEn, promptVi: x.promptVi, visual: x.visualSpec, focus: x.expectedOverviewFocusVi })),
    t2: unseen.task2Prompts.map((x) => ({ id: x.id, prompt: x.promptEn, promptVi: x.promptVi, focus: x.expectedStanceFocusVi ?? x.keyArgumentFocusVi ?? x.focusVi ?? "" })),
  });

  /* Câu và đoạn. */
  const lab = readBatches<Any>("content/writing-lab").map((x) => ({
    id: x.id, title: x.title, cat: x.category, band: x.difficulty, task: x.instructionVi, input: x.promptInput, weak: x.weakExampleEn, clear: x.clearExampleEn, flex: x.flexibleExampleEn, why: x.whyBetterVi, ok: x.acceptableAnswers ?? [],
  }));
  write("writing/lab.json", lab);

  /* Cách diễn đạt theo chức năng. */
  const bank = readBatches<Any>("content/playbook/sentence-bank");
  const cats = new Map<string, { id: string; name: string; items: Any[] }>();
  for (const b of bank) {
    const c = cats.get(b.category as string) ?? { id: b.category as string, name: b.categoryLabelVi as string, items: [] };
    c.items.push({ id: b.id, en: b.patternEn, vi: b.meaningVi, reg: b.register, ex: b.exampleEn, exVi: b.exampleVi, use: b.suitableContextVi, err: b.commonMistakeVi, simple: b.simplerAlternativeEn ?? b.simplerAlternative ?? "" });
    cats.set(c.id, c);
  }
  for (const c of cats.values()) write(`express/${c.id}.json`, c);
  write("express/index.json", [...cats.values()].map(({ id, name, items }) => ({ id, name, n: items.length, speaking: items.filter((i) => /speak/.test(i.reg as string)).length })));

  /* Khung triển khai theo dạng đề: giữ một mức dễ hiểu, không bắt học thuộc. */
  const guide = (file: string) => {
    const all = readJson<Any[]>(file);
    const groups = [...new Set(all.map((t) => t.groupKey as string))];
    return groups.map((g) => {
      const t = all.find((x) => x.groupKey === g && x.isRecommendedDefault) ?? all.find((x) => x.groupKey === g)!;
      return { id: g, name: (t.groupTitleVi as string).replace(/\s*\(.*\)$/, ""), en: t.groupTitleEn, note: t.explanationVi, parts: (t.sections as Any[]).map((s) => ({ name: s.labelVi, goal: s.purposeVi, en: s.templateEn, vi: s.translationVi })) };
    });
  };
  write("writing/frames.json", { t1: guide("content/playbook/writing-task1-templates.json"), t2: guide("content/playbook/writing-task2-templates.json"), paragraphs: readJson("content/playbook/paragraph-models.json") });
  write("speaking/frames.json", { p1: guide("content/playbook/speaking-part1-templates.json"), p2: guide("content/playbook/speaking-part2-templates.json"), p3: guide("content/playbook/speaking-part3-templates.json"), rescue: (readJson<{ speakingKit: Any[] }>("content/playbook/emergency-kits.json")).speakingKit });

  /* Kho ý tưởng theo chủ đề. */
  const ideas = new Map<string, { id: string; name: string; items: Any[] }>();
  for (const i of readBatches<Any>("content/playbook/idea-bank")) {
    const k = i.topicKey as string;
    const g = ideas.get(k) ?? { id: k, name: i.topicTitleVi as string, items: [] };
    g.items.push({ id: i.id, side: i.stance, en: i.claimEn, vi: i.claimVi, why: i.explanationEn, whyVi: i.explanationVi, ex: i.exampleEn, exVi: i.exampleVi, but: i.counterpointEn, butVi: i.counterpointVi, col: i.collocations, chapter: i.linkedTopicChapterId });
    ideas.set(k, g);
  }
  for (const g of ideas.values()) write(`ideas/${g.id}.json`, g);
  write("ideas/index.json", [...ideas.values()].map(({ id, name, items }) => ({ id, name, n: items.length, chapter: items[0]!.chapter })));
  if (!fs.existsSync("content/playbook/idea-bank")) problems.push("thiếu kho ý tưởng");

  return [
    ...index.t1.map((x) => ({ t: x.title as string, s: T1_KIND[x.kind as string] ?? "", k: "Task 1", to: `/writing/${x.id as string}` })),
    ...index.t2.map((x) => ({ t: x.title as string, s: `${T2_TYPE[x.kind as string] ?? ""}, ${topicName(x.topic as string)}`, k: "Task 2", to: `/writing/${x.id as string}` })),
  ];
}
