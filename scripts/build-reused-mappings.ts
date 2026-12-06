import fs from "node:fs";
import path from "node:path";
import type {
  SpeakingPart1Group,
  SpeakingPart2Card,
  SpeakingPart3Question,
  WritingTask1Item,
  WritingTask2Item,
} from "../shared/schemas/content.js";
import {
  ReusedMappingsSchema,
  type ReusedMappings,
  type SpeakingPart1GroupKey,
  type SpeakingPart2GroupKey,
  type SpeakingPart3GroupKey,
  type Task1GroupKey,
  type Task2GroupKey,
} from "../shared/schemas/playbook.js";

function readBatches<T>(dir: string): T[] {
  const fullDir = path.resolve(dir);
  const files = fs
    .readdirSync(fullDir)
    .filter((f) => f.startsWith("batch-") && f.endsWith(".json"))
    .sort();
  const out: T[] = [];
  for (const f of files) {
    const arr = JSON.parse(fs.readFileSync(path.join(fullDir, f), "utf-8")) as T[];
    out.push(...arr);
  }
  return out;
}

function classifyTask1(item: WritingTask1Item): { groupKey: Task1GroupKey; isDynamic: boolean } {
  const lowerPrompt = item.promptEn.toLowerCase();
  const hasYears =
    /\b(19\d{2}|20\d{2})\b.*\b(19\d{2}|20\d{2})\b/.test(lowerPrompt) ||
    /\b(between|from)\s+\d{4}\s+(and|to)\s+\d{4}\b/.test(lowerPrompt) ||
    /\bover\s+(the\s+)?\d+[- ]year/.test(lowerPrompt);

  if (item.chartType === "map") {
    const isMulti =
      /\bbefore\b|\bafter\b|\btwo maps\b|\bchanges\b|\b19\d{2}\b|\b20\d{2}\b/.test(lowerPrompt) &&
      item.visualSpec.kind === "map";
    return {
      groupKey: isMulti ? "multiple_maps" : "map_layout",
      isDynamic: isMulti,
    };
  }
  if (item.chartType === "process") {
    const isNatural =
      /\blife cycle\b|\bfrog\b|\bbutterfly\b|\bsalmon\b|\bwater cycle\b|\bnatural\b|\bcarbon\b|\brain\b|\bseed\b|\bflower\b/.test(
        lowerPrompt,
      );
    const isMfg =
      /\bmanufactur|\bproduc|\bfactory\b|\bmaking\b|\brecycl|\bcement\b|\bbrick\b|\bchocolate\b|\bcoffee\b|\btea\b|\bglass\b|\bpaper\b|\bbottle\b/.test(
        lowerPrompt,
      );
    if (isNatural) return { groupKey: "natural_process", isDynamic: false };
    if (isMfg) return { groupKey: "manufacturing_process", isDynamic: false };
    return { groupKey: "process_diagram", isDynamic: false };
  }
  if (item.chartType === "mixed") {
    return { groupKey: "mixed_charts", isDynamic: hasYears };
  }
  if (item.chartType === "line") {
    return { groupKey: "line_graph", isDynamic: true };
  }
  if (item.chartType === "bar") {
    return { groupKey: "bar_chart", isDynamic: hasYears };
  }
  if (item.chartType === "pie") {
    return { groupKey: "pie_chart", isDynamic: hasYears };
  }
  if (item.chartType === "table") {
    return { groupKey: "table", isDynamic: hasYears };
  }
  return { groupKey: hasYears ? "dynamic_charts" : "static_charts", isDynamic: hasYears };
}

function classifyTask2(item: WritingTask2Item): Task2GroupKey {
  const q = item.promptEn.toLowerCase();
  if (item.questionType === "agree_disagree" || item.questionType === "opinion") {
    if (q.includes("to what extent")) return "to_what_extent";
    return "agree_or_disagree";
  }
  if (item.questionType === "discuss_both_views") return "discuss_both_views";
  if (item.questionType === "advantages_disadvantages") return "advantages_disadvantages";
  if (item.questionType === "outweigh") return "outweigh";
  if (item.questionType === "causes_effects") return "causes_solutions";
  if (item.questionType === "problems_solutions") return "problems_solutions";
  if (item.questionType === "positive_negative") return "positive_or_negative";
  if (item.questionType === "two_part") return "two_part_questions";
  if (item.questionType === "mixed_type") return "mixed_questions";
  return "direct_questions";
}

function classifySpeakingPart1(questionEn: string): SpeakingPart1GroupKey {
  const q = questionEn.toLowerCase();
  if (/\bused to\b|\bchanged\b|\bpast\b|\bchild\b|\bwhen you were\b|\bten years\b/.test(q)) {
    return "past_vs_present";
  }
  if (/\bin the future\b|\bwould you like\b|\bplan to\b|\bnext few years\b|\bsomeday\b/.test(q)) {
    return "future_intentions";
  }
  if (/\bhow often\b|\busually\b|\bevery day\b|\bfrequently\b|\bweekends\b/.test(q)) {
    return "frequency";
  }
  if (/\bprefer\b|\bor\b|\bbetter\b|\bwhich\b/.test(q)) {
    return "preferences_choices";
  }
  if (/\blike\b|\benjoy\b|\bfavourite\b|\bfavorite\b|\blove\b|\binterested\b/.test(q)) {
    return "likes_dislikes";
  }
  return "habits_routines";
}

function classifySpeakingPart2(card: SpeakingPart2Card): {
  groupKey: SpeakingPart2GroupKey;
  recommendedStoryId: string;
} {
  const c = card.category;
  if (c === "person") {
    return { groupKey: "person_portrait_episode", recommendedStoryId: "ps-01" };
  }
  if (c === "place") {
    return { groupKey: "place_spatial_memory", recommendedStoryId: "ps-07" };
  }
  if (c === "object" || c === "book_film") {
    return { groupKey: "object_tech_utility", recommendedStoryId: "ps-13" };
  }
  return { groupKey: "chronological_experience", recommendedStoryId: "ps-18" };
}

function classifySpeakingPart3(q: SpeakingPart3Question): SpeakingPart3GroupKey {
  const t = q.questionEn.toLowerCase();
  if (/\bfuture\b|\bwill\b|\bnext 20 years\b|\bdecades\b|\bbecome more common\b/.test(t)) {
    return "future_prediction";
  }
  if (/\badvantage|\bdisadvantage|\bbenefit|\bdrawback|\bpositive or negative\b/.test(t)) {
    return "advantages_disadvantages";
  }
  if (/\bcompar|\bdiffer|\bbetween\b|\brather than\b|\byounger.*older\b|\bcities.*rural\b/.test(t)) {
    return "comparison";
  }
  if (/\bwhy\b|\bcause|\breason|\blead to\b|\bcontribute to\b/.test(t)) {
    return "cause";
  }
  if (/\bhow can\b|\bsolve\b|\bsolution|\bgovernment\b|\bencourage\b|\bprevent\b|\bimprove\b/.test(t)) {
    return "solution";
  }
  if (/\bsociety\b|\bindividual|\bcommunity\b|\bresponsibility\b/.test(t)) {
    return "individual_and_society";
  }
  return "opinion";
}

function main() {
  const wt1 = readBatches<WritingTask1Item>("content/writing-task1");
  const wt2 = readBatches<WritingTask2Item>("content/writing-task2");
  const sp1 = readBatches<SpeakingPart1Group>("content/speaking/part1");
  const sp2 = readBatches<SpeakingPart2Card>("content/speaking/part2");
  const sp3 = readBatches<SpeakingPart3Question>("content/speaking/part3");

  const mappings: ReusedMappings = {
    writingTask1: wt1.map((item) => {
      const cls = classifyTask1(item);
      return {
        sourceId: item.id,
        groupKey: cls.groupKey,
        isDynamic: cls.isDynamic,
        title: item.title,
        topic: item.topic,
        difficulty: item.difficulty,
      };
    }),
    writingTask2: wt2.map((item) => ({
      sourceId: item.id,
      groupKey: classifyTask2(item),
      title: item.title,
      topic: item.topic,
      difficulty: item.difficulty,
    })),
    speakingPart1: sp1.flatMap((grp) =>
      grp.questions.map((q) => ({
        sourceGroupId: grp.id,
        questionId: q.id,
        groupKey: classifySpeakingPart1(q.questionEn),
        topic: grp.topic,
        questionEn: q.questionEn,
      })),
    ),
    speakingPart2: sp2.map((card) => {
      const cls = classifySpeakingPart2(card);
      return {
        sourceId: card.id,
        category: card.category,
        groupKey: cls.groupKey,
        recommendedStoryId: cls.recommendedStoryId,
        title: card.title,
      };
    }),
    speakingPart3: sp3.map((q) => ({
      sourceId: q.id,
      groupKey: classifySpeakingPart3(q),
      topic: q.topic,
      questionEn: q.questionEn,
    })),
  };

  const validated = ReusedMappingsSchema.parse(mappings);
  fs.mkdirSync(path.resolve("content/playbook"), { recursive: true });
  fs.writeFileSync(
    path.resolve("content/playbook/reused-mappings.json"),
    `${JSON.stringify(validated, null, 2)}\n`,
    "utf-8",
  );

  console.log("Generated content/playbook/reused-mappings.json:", {
    writingTask1: validated.writingTask1.length,
    writingTask2: validated.writingTask2.length,
    speakingPart1: validated.speakingPart1.length,
    speakingPart2: validated.speakingPart2.length,
    speakingPart3: validated.speakingPart3.length,
  });
}

main();
