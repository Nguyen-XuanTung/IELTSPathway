import fs from "node:fs";
import path from "node:path";
import { loadContentBank } from "../server/db/contentRepository.js";
import {
  DiagnosticPackSchema,
  GrammarLessonSchema,
  MicroExerciseSchema,
  PronunciationLessonSchema,
  ReadingFullTestSchema,
  ReadingPassageSchema,
  SpeakingPart1GroupSchema,
  SpeakingPart2CardSchema,
  SpeakingPart3QuestionSchema,
  TopicChapterSchema,
  UnseenReadinessPackSchema,
  VocabEntrySchema,
  WritingTask1ItemSchema,
  WritingTask2ItemSchema,
} from "../shared/schemas/content.js";
import {
  AssetManifestEntrySchema,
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
import { validateReadingFullTest, validateReadingPassage } from "../shared/domain/readingValidator.js";
import { scanObjectForSlop, scanStringForSlop, textJaccardSimilarity } from "../shared/domain/antiSlop.js";
import type { z } from "zod";

export interface ValidationSummary {
  counts: Record<string, number>;
  errors: string[];
  warnings: string[];
  totalChecked: number;
}

function validateCollection<T extends { id: string }>(
  label: string,
  items: unknown[],
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  seenIds: Set<string>,
  errors: string[],
): T[] {
  const valid: T[] = [];
  for (let i = 0; i < items.length; i++) {
    const raw = items[i];
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      const id =
        raw && typeof raw === "object" && "id" in raw ? String((raw as { id: unknown }).id) : `index-${i}`;
      const issue = parsed.error.issues[0];
      errors.push(`[${label}:${id}] Schema error at ${issue?.path.join(".")}: ${issue?.message}`);
      continue;
    }
    if (seenIds.has(parsed.data.id)) {
      errors.push(`[${label}:${parsed.data.id}] Duplicate content ID.`);
      continue;
    }
    seenIds.add(parsed.data.id);

    const slop = scanObjectForSlop(parsed.data, `${label}:${parsed.data.id}`);
    for (const v of slop) {
      errors.push(`[${v.path}] Anti-slop violation (${v.rule}): "${v.excerpt}"`);
    }

    valid.push(parsed.data);
  }
  return valid;
}

export function runContentValidation(rootDir?: string): ValidationSummary {
  const bank = loadContentBank(rootDir);
  const errors: string[] = [];
  const warnings: string[] = [];
  const seenIds = new Set<string>();

  const grammar = validateCollection("grammar", bank.grammar, GrammarLessonSchema, seenIds, errors);
  const vocab = validateCollection("vocabulary", bank.vocabulary, VocabEntrySchema, seenIds, errors);
  const wt1 = validateCollection("writingTask1", bank.writingTask1, WritingTask1ItemSchema, seenIds, errors);
  const wt2 = validateCollection("writingTask2", bank.writingTask2, WritingTask2ItemSchema, seenIds, errors);
  const wt2Ideas = validateCollection("wt2IdeaMaps", bank.wt2IdeaMaps, WritingTask2IdeaMapSchema, seenIds, errors);
  const writingLab = validateCollection("writingLab", bank.writingLab, SentenceLabExerciseSchema, seenIds, errors);
  const reading = validateCollection("reading", bank.readingPassages, ReadingPassageSchema, seenIds, errors);
  const tests = validateCollection("readingTests", bank.readingTests, ReadingFullTestSchema, seenIds, errors);
  const readingSkills = validateCollection("readingSkillDrills", bank.readingSkillDrills, ReadingSkillDrillSchema, seenIds, errors);
  const sp1 = validateCollection("speakingPart1", bank.speakingPart1, SpeakingPart1GroupSchema, seenIds, errors);
  const sp2 = validateCollection("speakingPart2", bank.speakingPart2, SpeakingPart2CardSchema, seenIds, errors);
  const sp3 = validateCollection("speakingPart3", bank.speakingPart3, SpeakingPart3QuestionSchema, seenIds, errors);
  const spVisual = validateCollection("speakingVisuals", bank.speakingVisuals, VisualSpeakingScenarioSchema, seenIds, errors);
  const pron = validateCollection("pronunciation", bank.pronunciation, PronunciationLessonSchema, seenIds, errors);
  const pronVisuals = validateCollection("pronunciationVisuals", bank.pronunciationVisuals, PronunciationVisualSpecSchema, seenIds, errors);
  const gramVisuals = validateCollection("grammarVisuals", bank.grammarVisuals, GrammarVisualSpecSchema, seenIds, errors);
  const vocVisuals = validateCollection("vocabVisuals", bank.vocabVisuals, VocabVisualSpecSchema, seenIds, errors);
  const topicVisuals = validateCollection("topicVisuals", bank.topicVisuals, TopicVisualSpecSchema, seenIds, errors);
  const topics = validateCollection("topics", bank.topics, TopicChapterSchema, seenIds, errors);
  const exercises = validateCollection("exercises", bank.exercises, MicroExerciseSchema, seenIds, errors);

  // Enforce unique normalized vocabulary headwords across ALL batches
  const seenVocabWords = new Map<string, string>();
  for (const v of vocab) {
    const key = v.word.trim().toLowerCase();
    const prevId = seenVocabWords.get(key);
    if (prevId) {
      errors.push(`[vocabulary:${v.id}] Duplicate headword '${v.word}' already defined in ${prevId}.`);
    } else {
      seenVocabWords.set(key, v.id);
    }
  }

  // Enforce options contain correctAnswer / acceptedAnswers
  for (const g of grammar) {
    for (const ge of g.guidedExercises) {
      if (ge.options && !ge.options.includes(ge.correctAnswer)) {
        errors.push(`[grammar:${g.id}] Guided exercise ${ge.id} answer not in options.`);
      }
    }
    for (const cc of g.conceptChecks) {
      if (!cc.options.includes(cc.correctAnswer)) {
        errors.push(`[grammar:${g.id}] Concept check ${cc.id} answer not in options.`);
      }
    }
  }
  for (const ex of exercises) {
    if (ex.options && !ex.acceptedAnswers.some((a) => ex.options!.includes(a))) {
      errors.push(`[exercises:${ex.id}] acceptedAnswers not found in options.`);
    }
  }

  if (bank.diagnostic) {
    const diagParsed = DiagnosticPackSchema.safeParse(bank.diagnostic);
    if (!diagParsed.success) {
      errors.push(`[diagnostic] ${diagParsed.error.issues[0]?.message ?? "Invalid diagnostic pack"}`);
    } else {
      const diagReadingIssues = validateReadingPassage(diagParsed.data.readingPassage);
      for (const iss of diagReadingIssues) {
        errors.push(`[diagnostic:${iss.itemId}] ${iss.field}: ${iss.message}`);
      }
      const slop = scanObjectForSlop(diagParsed.data, "diagnostic");
      for (const v of slop) {
        errors.push(`[${v.path}] Anti-slop violation (${v.rule}): "${v.excerpt}"`);
      }
    }
  }

  // Task 1 chart & numeric consistency checks
  for (const item of wt1) {
    for (const iss of validateWritingTask1Item(item)) {
      errors.push(`[writingTask1:${iss.itemId}] ${iss.field}: ${iss.message}`);
    }
  }

  // Reading verbatim quote & word limit checks
  const passageMap = new Map(reading.map((p) => [p.id, p]));
  for (const passage of reading) {
    for (const iss of validateReadingPassage(passage)) {
      errors.push(`[reading:${iss.itemId}] ${iss.field}: ${iss.message}`);
    }
  }
  for (const test of tests) {
    for (const iss of validateReadingFullTest(test, passageMap)) {
      errors.push(`[readingTest:${iss.itemId}] ${iss.field}: ${iss.message}`);
    }
    const ranks = test.passageIds.map((pid) => Number((passageMap.get(pid)?.difficulty ?? "0").replace("+", "")));
    if (ranks.length === 3 && !(ranks[0]! <= ranks[1]! && ranks[1]! <= ranks[2]!)) {
      errors.push(`[readingTest:${test.id}] Passage difficulties are not monotonic (${ranks.join(" -> ")}).`);
    }
  }

  // Validate held-out Unseen Readiness Pack & guarantee zero overlap with curriculum
  if (bank.unseenReadiness) {
    const unseenParsed = UnseenReadinessPackSchema.safeParse(bank.unseenReadiness);
    if (!unseenParsed.success) {
      const iss = unseenParsed.error.issues[0];
      errors.push(`[unseenReadiness] Schema error at ${iss?.path.join(".")}: ${iss?.message}`);
    } else {
      const up = unseenParsed.data;
      const unseenTotalQ = up.readingTest.passages.reduce((acc, p) => acc + p.questions.length, 0);
      if (unseenTotalQ !== 40) {
        errors.push(`[unseenReadiness] Expected 40 unseen reading questions, got ${unseenTotalQ}.`);
      }
      const unseenRanks = up.readingTest.passages.map((p) => Number(p.difficulty.replace("+", "")));
      if (!(unseenRanks[0]! <= unseenRanks[1]! && unseenRanks[1]! <= unseenRanks[2]!)) {
        errors.push(`[unseenReadiness] Unseen passages difficulty must increase monotonically.`);
      }
      for (const p of up.readingTest.passages) {
        if (seenIds.has(p.id)) {
          errors.push(`[unseenReadiness:${p.id}] Collides with curriculum ID.`);
        }
        for (const iss of validateReadingPassage(p)) {
          errors.push(`[unseenReadiness:${iss.itemId}] ${iss.field}: ${iss.message}`);
        }
        const unseenText = p.paragraphs.map((x) => x.text).join(" ");
        for (const cur of reading) {
          if (cur.title.toLowerCase() === p.title.toLowerCase()) {
            errors.push(`[unseenReadiness:${p.id}] Title overlaps curriculum passage ${cur.id}.`);
          }
          const sim = textJaccardSimilarity(unseenText, cur.paragraphs.map((x) => x.text).join(" "));
          if (sim > 0.25) {
            errors.push(`[unseenReadiness:${p.id}] Text overlap (${sim.toFixed(2)}) with ${cur.id}.`);
          }
        }
      }
      for (const iss of validateWritingTask1Item(up.writingTask1)) {
        errors.push(`[unseenReadiness:${iss.itemId}] ${iss.field}: ${iss.message}`);
      }
      for (const v of scanObjectForSlop(up, "unseenReadiness")) {
        errors.push(`[${v.path}] Anti-slop violation (${v.rule}): "${v.excerpt}"`);
      }
    }
  }

  // Near-duplicate check within WT2 prompts
  for (let i = 0; i < wt2.length; i++) {
    for (let j = i + 1; j < wt2.length; j++) {
      const sim = textJaccardSimilarity(wt2[i]!.promptEn, wt2[j]!.promptEn);
      if (sim > 0.72) {
        errors.push(`[duplicate:wt2] ${wt2[i]!.id} and ${wt2[j]!.id} similarity ${sim.toFixed(2)}`);
      }
    }
  }

  // Validate ASSET_MANIFEST.json if present
  const manifestPath = path.resolve("ASSET_MANIFEST.json");
  if (fs.existsSync(manifestPath)) {
    const rawManifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8")) as unknown[];
    const seenAssets = new Set<string>();
    for (let i = 0; i < rawManifest.length; i++) {
      const parsed = AssetManifestEntrySchema.safeParse(rawManifest[i]);
      if (!parsed.success) {
        errors.push(`[ASSET_MANIFEST:#${i}] ${parsed.error.issues[0]?.message ?? "Invalid entry"}`);
        continue;
      }
      if (seenAssets.has(parsed.data.assetId)) {
        errors.push(`[ASSET_MANIFEST:${parsed.data.assetId}] Duplicate assetId.`);
      }
      seenAssets.add(parsed.data.assetId);
      if (parsed.data.path.startsWith("public/")) {
        const diskPath = path.resolve(parsed.data.path);
        if (!fs.existsSync(diskPath)) {
          errors.push(`[ASSET_MANIFEST:${parsed.data.assetId}] Missing asset file ${parsed.data.path}`);
        }
      }
    }
  }

  // Scan root markdown docs for anti-slop compliance
  for (const file of fs.readdirSync(process.cwd())) {
    if (file.endsWith(".md") && !file.startsWith("CONTENT_VALIDATION_REPORT")) {
      const mdText = fs.readFileSync(path.join(process.cwd(), file), "utf-8");
      for (const v of scanStringForSlop(mdText, `doc:${file}`)) {
        errors.push(`[${v.path}] Anti-slop violation (${v.rule}): "${v.excerpt}"`);
      }
    }
  }

  const counts = {
    grammar: grammar.length,
    vocabulary: vocab.length,
    writingTask1: wt1.length,
    writingTask2: wt2.length,
    wt2IdeaMaps: wt2Ideas.length,
    writingLab: writingLab.length,
    readingPassages: reading.length,
    readingTests: tests.length,
    readingSkillDrills: readingSkills.length,
    speakingPart1: sp1.length,
    speakingPart2: sp2.length,
    speakingPart3: sp3.length,
    speakingVisuals: spVisual.length,
    pronunciation: pron.length,
    pronunciationVisuals: pronVisuals.length,
    grammarVisuals: gramVisuals.length,
    vocabVisuals: vocVisuals.length,
    topicVisuals: topicVisuals.length,
    topics: topics.length,
    exercises: exercises.length,
  };

  const totalChecked = Object.values(counts).reduce((a, b) => a + b, 0);
  return { counts, errors, warnings, totalChecked };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("validate-content.ts")) {
  const summary = runContentValidation();
  console.log("Content counts:", JSON.stringify(summary.counts, null, 2));
  console.log(`Total validated items: ${summary.totalChecked}`);
  if (summary.errors.length > 0) {
    console.error(`Validation failed with ${summary.errors.length} error(s):`);
    for (const err of summary.errors.slice(0, 30)) {
      console.error(" -", err);
    }
    process.exit(1);
  }
  console.log("Content validation PASSED with 0 errors.");
}
