import fs from "node:fs";
import path from "node:path";
import {
  GrammarLessonSchema,
  MicroExerciseSchema,
  PronunciationLessonSchema,
  ReadingPassageSchema,
  SpeakingPart1GroupSchema,
  SpeakingPart2CardSchema,
  SpeakingPart3QuestionSchema,
  TopicChapterSchema,
  VocabEntrySchema,
  WritingTask1ItemSchema,
  WritingTask2ItemSchema,
} from "../shared/schemas/content.js";
import {
  GrammarVisualSpecSchema,
  PronunciationVisualSpecSchema,
  ReadingSkillDrillSchema,
  SentenceLabExerciseSchema,
  TopicVisualSpecSchema,
  VisualSpeakingScenarioSchema,
  VocabVisualSpecSchema,
  WritingTask2IdeaMapSchema,
} from "../shared/schemas/visuals.js";
import { validateWritingTask1Item } from "../shared/domain/chartValidator.js";
import { validateReadingPassage } from "../shared/domain/readingValidator.js";
import { scanObjectForSlop } from "../shared/domain/antiSlop.js";
import type { z } from "zod";

const [, , filePath, kind] = process.argv;
if (!filePath || !kind) {
  console.error("Usage: tsx scripts/validate-file.ts <filePath> <kind>");
  process.exit(1);
}

const SCHEMA_MAP: Record<string, z.ZodTypeAny> = {
  grammar: GrammarLessonSchema,
  vocabulary: VocabEntrySchema,
  writing_task_1: WritingTask1ItemSchema,
  writing_task_2: WritingTask2ItemSchema,
  reading: ReadingPassageSchema,
  speaking_part_1: SpeakingPart1GroupSchema,
  speaking_part_2: SpeakingPart2CardSchema,
  speaking_part_3: SpeakingPart3QuestionSchema,
  pronunciation: PronunciationLessonSchema,
  topics: TopicChapterSchema,
  exercises: MicroExerciseSchema,
  grammar_visual: GrammarVisualSpecSchema,
  pronunciation_visual: PronunciationVisualSpecSchema,
  speaking_visual: VisualSpeakingScenarioSchema,
  vocab_visual: VocabVisualSpecSchema,
  topic_visual: TopicVisualSpecSchema,
  wt2_idea_map: WritingTask2IdeaMapSchema,
  writing_lab: SentenceLabExerciseSchema,
  reading_skills: ReadingSkillDrillSchema,
};

const schema = SCHEMA_MAP[kind];
if (!schema) {
  console.error(`Unknown kind: ${kind}`);
  process.exit(1);
}

const fullPath = path.resolve(filePath);
const raw = JSON.parse(fs.readFileSync(fullPath, "utf-8")) as unknown[];
if (!Array.isArray(raw)) {
  console.error("Expected JSON array");
  process.exit(1);
}

const errors: string[] = [];
const ids = new Set<string>();
const vocabWords = new Set<string>();

for (let i = 0; i < raw.length; i++) {
  const item = raw[i];
  const parsed = schema.safeParse(item);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    errors.push(`[#${i}] ${issue?.path.join(".")}: ${issue?.message}`);
    continue;
  }
  const data = parsed.data as { id: string };
  if (ids.has(data.id)) errors.push(`[#${i}] Duplicate ID ${data.id}`);
  ids.add(data.id);

  if (kind === "vocabulary") {
    const w = (parsed.data as { word: string }).word.trim().toLowerCase();
    if (vocabWords.has(w)) {
      errors.push(`[#${i}] Duplicate headword '${w}' inside batch`);
    }
    vocabWords.add(w);
  }

  for (const v of scanObjectForSlop(data, data.id)) {
    errors.push(`[${v.path}] Slop (${v.rule}): ${v.excerpt}`);
  }

  if (kind === "writing_task_1") {
    for (const iss of validateWritingTask1Item(parsed.data as never)) {
      errors.push(`[${iss.itemId}] ${iss.field}: ${iss.message}`);
    }
  }
  if (kind === "reading") {
    for (const iss of validateReadingPassage(parsed.data as never)) {
      errors.push(`[${iss.itemId}] ${iss.field}: ${iss.message}`);
    }
  }
}

if (errors.length > 0) {
  console.error(`FAILED (${errors.length} errors):`);
  for (const e of errors.slice(0, 20)) console.error(" -", e);
  process.exit(1);
}

console.log(`OK: ${filePath} (${raw.length} valid ${kind} items, 0 errors)`);
